import type { AnalysisMeta, AnalysisResult, GeoLocation } from "../types";

export interface AnalyzeResponse {
  result: AnalysisResult;
  meta: AnalysisMeta;
}

export interface SosDispatchResponse {
  alertId: string;
  status: string;
  timestamp: string;
  location: { latitude: number; longitude: number; mapsUrl: string | null } | null;
}

export async function analyzeSafety(
  base64Image: string,
  sceneHint?: string
): Promise<AnalyzeResponse> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      image: base64Image,
      mimeType: "image/jpeg",
      sceneHint,
    }),
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Safety analysis failed (${response.status}).`);
  }

  return (await response.json()) as AnalyzeResponse;
}

export async function dispatchSosAlert(params: {
  contactName: string;
  contactPhone: string;
  location: GeoLocation | null;
  result: AnalysisResult;
}): Promise<SosDispatchResponse> {
  const response = await fetch("/api/sos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contactName: params.contactName,
      contactPhone: params.contactPhone,
      latitude: params.location?.latitude,
      longitude: params.location?.longitude,
      riskLevel: params.result.riskLevel,
      safeScore: params.result.safeScore,
    }),
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || "Failed to dispatch SOS alert.");
  }

  return (await response.json()) as SosDispatchResponse;
}
