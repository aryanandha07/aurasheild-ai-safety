import crypto from "crypto";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type { AnalysisResult } from "../../types.js";
import type { AppConfig } from "../config.js";
import { TtlCache } from "./cache.js";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

const ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    safeScore: {
      type: Type.INTEGER,
      description: "Safety score from 0 (extreme danger) to 100 (completely safe).",
    },
    riskLevel: {
      type: Type.STRING,
      enum: ["Safe", "Moderate", "High", "Critical"],
    },
    crowdDensity: { type: Type.STRING },
    lightingCondition: { type: Type.STRING },
    threats: { type: Type.ARRAY, items: { type: Type.STRING } },
    safeZones: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedActions: { type: Type.ARRAY, items: { type: Type.STRING } },
    summary: { type: Type.STRING },
  },
  required: [
    "safeScore",
    "riskLevel",
    "crowdDensity",
    "lightingCondition",
    "threats",
    "safeZones",
    "recommendedActions",
    "summary",
  ],
};

const SIMULATION_SCENARIOS: Record<string, AnalysisResult> = {
  alley: {
    safeScore: 42,
    riskLevel: "High",
    crowdDensity: "Empty / Isolated",
    lightingCondition: "Dim / Heavy Shadows",
    threats: [
      "Low ambient illumination creates blind spots along side corridors.",
      "Zero bystander presence increases isolation risk during transit.",
    ],
    safeZones: [
      "Main arterial street intersection ahead with overhead LED lighting.",
      "24-hour convenience storefront visible 40m toward street exit.",
    ],
    recommendedActions: [
      "Move promptly toward the lit main avenue and avoid lingering near recessed doorways.",
      "Keep live GPS sharing active with your emergency contact until reaching a populated zone.",
    ],
    summary:
      "Isolated low-light corridor detected with limited visibility and minimal foot traffic. Transition to the illuminated main street recommended.",
  },
  transit: {
    safeScore: 71,
    riskLevel: "Moderate",
    crowdDensity: "Moderate / Steady Flow",
    lightingCondition: "Well-Lit Overhead Fluorescent",
    threats: [
      "Moderate crowd density around platform edges requires situational awareness for belongings.",
      "Unattended bags or blind corners near stairwell exits.",
    ],
    safeZones: [
      "Station attendant kiosk and CCTV-monitored concourse center.",
      "Well-lit boarding zone with emergency intercom pillar.",
    ],
    recommendedActions: [
      "Stand near the staffed kiosk or clearly marked CCTV safety zone.",
      "Keep bag zippers secured in front of you while moving through crowds.",
    ],
    summary:
      "Public transit environment with strong overhead illumination and steady commuter presence. Standard urban awareness advised.",
  },
  campus: {
    safeScore: 91,
    riskLevel: "Safe",
    crowdDensity: "Light Active Foot Traffic",
    lightingCondition: "Well-Lit / Clear Visibility",
    threats: ["No acute environmental hazards or blind-spot obstructions detected."],
    safeZones: [
      "Illuminated pedestrian walkway with unobstructed sightlines.",
      "Emergency blue-light call box along main plaza perimeter.",
    ],
    recommendedActions: [
      "Continue along the primary lit path and maintain normal situational awareness.",
    ],
    summary:
      "Clear, well-illuminated pedestrian corridor with open visibility and active surroundings. Low environmental risk.",
  },
};

export interface AnalyzeMeta {
  mode: "gemini" | "simulation";
  cached: boolean;
  frameHash: string;
  latencyMs: number;
  payloadBytes: number;
}

export class SafetyAnalyzerService {
  private readonly aiClient: GoogleGenAI | null = null;
  private readonly frameCache = new TtlCache<AnalysisResult>(100, 10 * 60 * 1000);

  constructor(private readonly config: AppConfig) {
    if (config.geminiApiKey) {
      this.aiClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
    }
  }

  get geminiConfigured(): boolean {
    return this.aiClient !== null;
  }

  validateImagePayload(base64Image: string, mimeType: string): { buffer: Buffer; mime: string } {
    const cleanMime = mimeType.trim().toLowerCase();
    if (!ALLOWED_MIMES.has(cleanMime)) {
      throw new Error(`Unsupported MIME type '${mimeType}'. Expected JPEG, PNG, or WebP.`);
    }

    const stripped = base64Image.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim();
    if (!stripped || !/^[A-Za-z0-9+/=]+$/.test(stripped)) {
      throw new Error("Invalid base64 image payload.");
    }

    const buffer = Buffer.from(stripped, "base64");
    if (buffer.length === 0) {
      throw new Error("Empty image buffer.");
    }
    if (buffer.length > this.config.maxImageBytes) {
      throw new Error(
        `Image exceeds ${Math.round(this.config.maxImageBytes / 1024)} KB limit.`
      );
    }

    return { buffer, mime: cleanMime };
  }

  private buildSimulatedResult(sceneHint?: string): AnalysisResult {
    if (sceneHint && SIMULATION_SCENARIOS[sceneHint]) {
      return SIMULATION_SCENARIOS[sceneHint];
    }
    return SIMULATION_SCENARIOS.transit;
  }

  async analyze(
    base64Image: string,
    mimeType: string = "image/jpeg",
    sceneHint?: string
  ): Promise<{ result: AnalysisResult; meta: AnalyzeMeta }> {
    const startedAt = Date.now();
    const { buffer, mime } = this.validateImagePayload(base64Image, mimeType);
    const frameHash = crypto
      .createHash("sha256")
      .update(buffer)
      .update(sceneHint || "")
      .digest("hex")
      .slice(0, 16);

    const cached = this.frameCache.get(frameHash);
    if (cached) {
      return {
        result: cached,
        meta: {
          mode: this.aiClient ? "gemini" : "simulation",
          cached: true,
          frameHash,
          latencyMs: Date.now() - startedAt,
          payloadBytes: buffer.length,
        },
      };
    }

    if (!this.aiClient) {
      const simResult = this.buildSimulatedResult(sceneHint);
      this.frameCache.set(frameHash, simResult);
      return {
        result: simResult,
        meta: {
          mode: "simulation",
          cached: false,
          frameHash,
          latencyMs: Date.now() - startedAt,
          payloadBytes: buffer.length,
        },
      };
    }

    try {
      const prompt =
        "You are AuraShield, a personal safety vision AI. Analyze this image objectively for environmental hazards, lighting, crowd density, potential risks, safer nearby zones, and concrete protective actions.";

      const response = await this.aiClient.models.generateContent({
        model: this.config.geminiModel,
        contents: {
          parts: [
            { inlineData: { mimeType: mime, data: buffer.toString("base64") } },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: ANALYSIS_SCHEMA,
          temperature: 0.3,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new Error("Empty Gemini response.");
      }

      const parsed = JSON.parse(rawText) as AnalysisResult;
      const normalized: AnalysisResult = {
        safeScore: Math.max(0, Math.min(100, Number(parsed.safeScore ?? 50))),
        riskLevel: parsed.riskLevel || "Moderate",
        crowdDensity: parsed.crowdDensity || "Unknown",
        lightingCondition: parsed.lightingCondition || "Unknown",
        threats: Array.isArray(parsed.threats) ? parsed.threats : [],
        safeZones: Array.isArray(parsed.safeZones) ? parsed.safeZones : [],
        recommendedActions: Array.isArray(parsed.recommendedActions)
          ? parsed.recommendedActions
          : [],
        summary: parsed.summary || "Assessment complete.",
      };

      this.frameCache.set(frameHash, normalized);
      return {
        result: normalized,
        meta: {
          mode: "gemini",
          cached: false,
          frameHash,
          latencyMs: Date.now() - startedAt,
          payloadBytes: buffer.length,
        },
      };
    } catch (err) {
      console.error("Gemini vision analysis fallback triggered:", err);
      const fallback = this.buildSimulatedResult(sceneHint);
      return {
        result: fallback,
        meta: {
          mode: "simulation",
          cached: false,
          frameHash,
          latencyMs: Date.now() - startedAt,
          payloadBytes: buffer.length,
        },
      };
    }
  }

  cacheStats() {
    return this.frameCache.stats();
  }
}
