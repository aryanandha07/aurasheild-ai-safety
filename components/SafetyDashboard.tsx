import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle,
  History,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sun,
  Users,
} from "lucide-react";
import { dispatchSosAlert, type SosDispatchResponse } from "../services/geminiService";
import type {
  AnalysisMeta,
  AnalysisResult,
  ContactInfo,
  GeoLocation,
  ScanHistoryEntry,
} from "../types";

interface SafetyDashboardProps {
  result: AnalysisResult;
  meta: AnalysisMeta | null;
  contact: ContactInfo;
  location: GeoLocation | null;
  history: ScanHistoryEntry[];
  onSelectHistory: (entry: ScanHistoryEntry) => void;
  onRestart: () => void;
}

const ScoreGauge: React.FC<{ score: number }> = ({ score }) => {
  const radius = 60;
  const stroke = 8;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  let colorClass = "text-emerald-400";
  if (score < 50) colorClass = "text-red-500";
  else if (score < 80) colorClass = "text-amber-400";

  return (
    <div className="relative flex items-center justify-center w-40 h-40">
      <svg height={radius * 2} width={radius * 2} className="transform -rotate-90">
        <circle
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
          fill="transparent"
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <circle
          stroke="currentColor"
          strokeWidth={stroke}
          strokeDasharray={`${circumference} ${circumference}`}
          style={{ strokeDashoffset, transition: "stroke-dashoffset 0.8s ease-in-out" }}
          strokeLinecap="round"
          fill="transparent"
          r={normalizedRadius}
          cx={radius}
          cy={radius}
          className={colorClass}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className={`text-4xl font-bold font-tech ${colorClass}`}>{score}</span>
        <span className="text-xs text-slate-400 uppercase tracking-wider">SafeScore</span>
      </div>
    </div>
  );
};

const SafetyDashboard: React.FC<SafetyDashboardProps> = ({
  result,
  meta,
  contact,
  location,
  history,
  onSelectHistory,
  onRestart,
}) => {
  const [sosState, setSosState] = useState<SosDispatchResponse | null>(null);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosError, setSosError] = useState<string>("");

  const handleTriggerSos = async () => {
    setSosLoading(true);
    setSosError("");
    try {
      const res = await dispatchSosAlert({
        contactName: contact.name,
        contactPhone: contact.phone,
        location,
        result,
      });
      setSosState(res);
    } catch (err: any) {
      setSosError(err?.message || "Failed to dispatch SOS.");
    } finally {
      setSosLoading(false);
    }
  };

  const riskBadgeClass =
    result.riskLevel === "Safe"
      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-400"
      : result.riskLevel === "Critical" || result.riskLevel === "High"
        ? "border-red-500/50 bg-red-500/10 text-red-400"
        : "border-amber-500/50 bg-amber-500/10 text-amber-400";

  return (
    <div className="flex flex-col h-full bg-slate-950 overflow-hidden relative">
      <div className="absolute bottom-6 right-6 z-50">
        <button
          type="button"
          onClick={onRestart}
          className="bg-cyan-600 hover:bg-cyan-500 text-white p-4 rounded-full shadow-[0_0_20px_rgba(8,145,178,0.5)] transition-all transform hover:scale-105 cursor-pointer"
          title="Scan Another Environment"
        >
          <RefreshCw size={22} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pb-28 max-w-4xl w-full mx-auto">
        <div className="p-6 pb-0 flex flex-col items-center">
          <h2 className="text-2xl font-tech text-white mb-5 tracking-widest">ANALYSIS COMPLETE</h2>
          <ScoreGauge score={result.safeScore} />

          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <span className={`px-4 py-1.5 rounded-full text-xs font-bold border ${riskBadgeClass}`}>
              {result.riskLevel.toUpperCase()} RISK
            </span>
            <span className="px-4 py-1.5 rounded-full text-xs border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
              Guardian: {contact.name}
            </span>
            {meta && (
              <span className="px-3 py-1.5 rounded-full text-xs border border-slate-700 bg-slate-900 text-slate-300 font-mono">
                {meta.mode.toUpperCase()}
                {meta.cached ? " • CACHED" : ""} &bull; {meta.latencyMs}ms &bull;{" "}
                {Math.max(1, Math.round(meta.payloadBytes / 1024))}KB
              </span>
            )}
          </div>
        </div>

        {/* SOS & Quick Emergency Actions */}
        <div className="px-6 mt-5">
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Siren className="text-red-400 shrink-0" size={20} />
              <div>
                <div className="text-sm font-bold text-white">Emergency Dispatch</div>
                <div className="text-xs text-slate-400">
                  Notify {contact.name} ({contact.phone}) with GPS &amp; risk telemetry
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`tel:${encodeURIComponent(contact.phone)}`}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <PhoneCall size={14} /> Call
              </a>
              <button
                type="button"
                onClick={handleTriggerSos}
                disabled={sosLoading}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <ShieldAlert size={14} /> {sosLoading ? "Dispatching..." : "Send SOS Telemetry"}
              </button>
            </div>
          </div>

          {sosError && <p className="text-xs text-red-400 mt-2">{sosError}</p>}
          {sosState && (
            <div className="mt-2 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                Alert <strong>{sosState.alertId}</strong> logged at{" "}
                {new Date(sosState.timestamp).toLocaleTimeString()}
              </span>
              {sosState.location?.mapsUrl && (
                <a
                  href={sosState.location.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-cyan-300 font-semibold"
                >
                  Open GPS Pin
                </a>
              )}
            </div>
          )}
        </div>

        {/* Crowd & Lighting */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800">
            <div className="flex items-center gap-2 mb-1.5 text-slate-400 text-xs uppercase tracking-wider">
              <Users size={14} /> Crowd Density
            </div>
            <div className="text-white font-semibold">{result.crowdDensity}</div>
          </div>
          <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800">
            <div className="flex items-center gap-2 mb-1.5 text-slate-400 text-xs uppercase tracking-wider">
              <Sun size={14} /> Lighting Condition
            </div>
            <div className="text-white font-semibold">{result.lightingCondition}</div>
          </div>
        </div>

        {/* Threats */}
        <div className="px-6 mb-5">
          <h3 className="text-slate-400 text-xs font-tech uppercase tracking-wider mb-3 flex items-center gap-2">
            <AlertTriangle size={15} className="text-amber-400" /> Detected Risks
          </h3>
          <div className="space-y-2.5">
            {result.threats.length > 0 ? (
              result.threats.map((threat, idx) => (
                <div key={idx} className="bg-red-950/25 border-l-2 border-red-500 p-3 rounded-r-lg">
                  <p className="text-red-200 text-sm">{threat}</p>
                </div>
              ))
            ) : (
              <div className="bg-emerald-950/25 border-l-2 border-emerald-500 p-3 rounded-r-lg">
                <p className="text-emerald-200 text-sm">No immediate threats detected.</p>
              </div>
            )}
          </div>
        </div>

        {/* Safe Zones & Actions */}
        <div className="px-6 mb-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <h3 className="text-slate-400 text-xs font-tech uppercase tracking-wider mb-3 flex items-center gap-2">
              <ShieldCheck size={15} className="text-cyan-400" /> Safe Zones &amp; Paths
            </h3>
            <div className="space-y-2">
              {result.safeZones.map((zone, idx) => (
                <div key={idx} className="flex items-start gap-2.5 bg-slate-900/50 p-3 rounded-lg border border-slate-800">
                  <CheckCircle size={15} className="text-cyan-400 mt-0.5 shrink-0" />
                  <p className="text-slate-300 text-sm">{zone}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-slate-400 text-xs font-tech uppercase tracking-wider mb-3 flex items-center gap-2">
              <ShieldCheck size={15} className="text-emerald-400" /> Recommended Actions
            </h3>
            <div className="space-y-2">
              {(result.recommendedActions || []).map((action, idx) => (
                <div key={idx} className="flex items-start gap-2.5 bg-slate-900/50 p-3 rounded-lg border border-slate-800">
                  <CheckCircle size={15} className="text-emerald-400 mt-0.5 shrink-0" />
                  <p className="text-slate-300 text-sm">{action}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="px-6 mb-6">
          <h3 className="text-slate-400 text-xs font-tech uppercase tracking-wider mb-2">AI Summary</h3>
          <p className="text-slate-300 text-sm leading-relaxed bg-slate-900/40 p-4 rounded-xl border border-slate-800">
            {result.summary}
          </p>
        </div>

        {/* Scan History */}
        {history.length > 1 && (
          <div className="px-6 mb-6">
            <h3 className="text-slate-400 text-xs font-tech uppercase tracking-wider mb-2.5 flex items-center gap-2">
              <History size={14} className="text-cyan-400" /> Recent Scans ({history.length})
            </h3>
            <div className="flex gap-2.5 overflow-x-auto pb-2">
              {history.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onSelectHistory(item)}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-left cursor-pointer transition"
                >
                  <div className="text-xs font-bold text-white">
                    Score {item.result.safeScore} &bull; {item.result.riskLevel}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {new Date(item.timestamp).toLocaleTimeString()}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SafetyDashboard;
