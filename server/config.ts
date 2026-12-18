import dotenv from "dotenv";

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  geminiApiKey: string;
  geminiModel: string;
  maxImageBytes: number;
  rateLimitMax: number;
  rateLimitWindowMs: number;
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || "development";
  return {
    port: Number(process.env.PORT || 4000),
    nodeEnv,
    isProduction: nodeEnv === "production",
    geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
    geminiModel: (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim(),
    maxImageBytes: Math.max(100_000, Number(process.env.MAX_IMAGE_BYTES || 4_000_000)),
    rateLimitMax: Math.max(1, Number(process.env.RATE_LIMIT_MAX || 20)),
    rateLimitWindowMs: Math.max(1000, Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000)),
  };
}
