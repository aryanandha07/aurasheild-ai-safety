export interface ContactInfo {
  name: string;
  phone: string;
}

export interface AnalysisResult {
  safeScore: number;
  riskLevel: "Safe" | "Moderate" | "High" | "Critical";
  crowdDensity: string;
  lightingCondition: string;
  threats: string[];
  safeZones: string[];
  recommendedActions: string[];
  summary: string;
}

export interface AnalysisMeta {
  mode: "gemini" | "simulation";
  cached: boolean;
  frameHash: string;
  latencyMs: number;
  payloadBytes: number;
}

export interface ScanHistoryEntry {
  id: string;
  timestamp: string;
  result: AnalysisResult;
  meta: AnalysisMeta;
}

export enum AppState {
  SETUP = "SETUP",
  CAMERA = "CAMERA",
  ANALYZING = "ANALYZING",
  RESULTS = "RESULTS",
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
  timestamp: number;
}
