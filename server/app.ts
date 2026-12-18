import crypto from "crypto";
import express, { type Express, type Request, type Response } from "express";
import { loadConfig, type AppConfig } from "./config.js";
import { createRateLimiter, securityHeaders } from "./middleware/security.js";
import { SafetyAnalyzerService } from "./services/safetyAnalyzer.js";

export function createApp(customConfig?: Partial<AppConfig>): Express {
  const config: AppConfig = { ...loadConfig(), ...customConfig };
  const app = express();
  const startedAt = Date.now();

  const analyzer = new SafetyAnalyzerService(config);
  const analyzeRateLimit = createRateLimiter(config.rateLimitMax, config.rateLimitWindowMs);

  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use(express.json({ limit: "6mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      environment: config.nodeEnv,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      geminiConfigured: analyzer.geminiConfigured,
      maxImageBytes: config.maxImageBytes,
      frameCache: analyzer.cacheStats(),
    });
  });

  app.post("/api/analyze", analyzeRateLimit, async (req: Request, res: Response) => {
    const { image, mimeType, sceneHint } = req.body || {};
    if (typeof image !== "string" || !image.trim()) {
      res.status(400).json({ error: "Missing required base64 'image' field." });
      return;
    }

    try {
      const output = await analyzer.analyze(
        image,
        typeof mimeType === "string" ? mimeType : "image/jpeg",
        typeof sceneHint === "string" ? sceneHint : undefined
      );
      res.json(output);
    } catch (err: any) {
      res.status(400).json({ error: err?.message || "Invalid image payload." });
    }
  });

  app.post("/api/sos", analyzeRateLimit, (req: Request, res: Response) => {
    const { contactName, contactPhone, latitude, longitude, riskLevel, safeScore } = req.body || {};
    if (typeof contactName !== "string" || typeof contactPhone !== "string" || !contactName.trim() || !contactPhone.trim()) {
      res.status(400).json({ error: "contactName and contactPhone are required." });
      return;
    }

    const hasCoords = typeof latitude === "number" && typeof longitude === "number";
    const mapsUrl = hasCoords
      ? `https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`
      : null;

    const alertId = `SOS-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    res.status(201).json({
      alertId,
      status: "dispatched",
      timestamp: new Date().toISOString(),
      recipient: { name: contactName.trim().slice(0, 80), phone: contactPhone.trim().slice(0, 32) },
      location: hasCoords ? { latitude, longitude, mapsUrl } : null,
      assessment: {
        riskLevel: typeof riskLevel === "string" ? riskLevel : "Unknown",
        safeScore: typeof safeScore === "number" ? safeScore : null,
      },
    });
  });

  app.use("/api/*", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found." });
  });

  return app;
}
