import React, { lazy, Suspense, useEffect, useState } from "react";
import CameraScanner from "./components/CameraScanner";
import SetupForm from "./components/SetupForm";
import Loader from "./components/ui/Loader";
import { analyzeSafety } from "./services/geminiService";
import {
  AppState,
  type AnalysisMeta,
  type AnalysisResult,
  type ContactInfo,
  type GeoLocation,
  type ScanHistoryEntry,
} from "./types";

const SafetyDashboard = lazy(() => import("./components/SafetyDashboard"));

const CONTACT_KEY = "aurashield_contact";
const HISTORY_KEY = "aurashield_scan_history";

const App: React.FC = () => {
  const [contact, setContact] = useState<ContactInfo | null>(() => {
    try {
      const saved = localStorage.getItem(CONTACT_KEY);
      return saved ? (JSON.parse(saved) as ContactInfo) : null;
    } catch {
      return null;
    }
  });

  const [appState, setAppState] = useState<AppState>(() =>
    contact ? AppState.CAMERA : AppState.SETUP
  );
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [analysisMeta, setAnalysisMeta] = useState<AnalysisMeta | null>(null);
  const [scanError, setScanError] = useState<string>("");
  const [location, setLocation] = useState<GeoLocation | null>(null);
  const [locationStatus, setLocationStatus] = useState<string>("");
  const [history, setHistory] = useState<ScanHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      return saved ? (JSON.parse(saved) as ScanHistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (appState !== AppState.SETUP) {
      if ("geolocation" in navigator) {
        setLocationStatus("Acquiring GPS...");
        const watchId = navigator.geolocation.watchPosition(
          (position) => {
            setLocation({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              timestamp: position.timestamp,
            });
            setLocationStatus("GPS Locked");
          },
          () => {
            setLocationStatus("GPS Unavailable");
          }
        );
        return () => navigator.geolocation.clearWatch(watchId);
      }
      setLocationStatus("GPS Unavailable");
    }
  }, [appState]);

  const handleSetupComplete = (info: ContactInfo) => {
    setContact(info);
    localStorage.setItem(CONTACT_KEY, JSON.stringify(info));
    setAppState(AppState.CAMERA);
  };

  const handleScan = async (base64Image: string, sceneHint?: string) => {
    setScanError("");
    setAppState(AppState.ANALYZING);

    try {
      const { result, meta } = await analyzeSafety(base64Image, sceneHint);
      setAnalysisResult(result);
      setAnalysisMeta(meta);

      const entry: ScanHistoryEntry = {
        id: meta.frameHash + "-" + Date.now(),
        timestamp: new Date().toISOString(),
        result,
        meta,
      };
      setHistory((prev) => {
        const next = [entry, ...prev].slice(0, 12);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return next;
      });
      setAppState(AppState.RESULTS);
    } catch (err: any) {
      setScanError(err?.message || "Safety scan failed. Please retry.");
      setAppState(AppState.CAMERA);
    }
  };

  return (
    <div className="relative w-full h-screen bg-slate-950 text-slate-100 overflow-hidden font-sans">
      {scanError && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-red-950/90 border border-red-500 text-red-200 px-4 py-2 rounded-xl text-xs">
          {scanError}
        </div>
      )}

      {appState === AppState.SETUP && (
        <SetupForm initialContact={contact} onComplete={handleSetupComplete} />
      )}

      {appState === AppState.CAMERA && (
        <CameraScanner
          onScan={handleScan}
          onEditContact={() => setAppState(AppState.SETUP)}
          locationStatus={locationStatus}
        />
      )}

      {appState === AppState.ANALYZING && <Loader />}

      {appState === AppState.RESULTS && analysisResult && contact && (
        <Suspense fallback={<Loader />}>
          <SafetyDashboard
            result={analysisResult}
            meta={analysisMeta}
            contact={contact}
            location={location}
            history={history}
            onSelectHistory={(entry) => {
              setAnalysisResult(entry.result);
              setAnalysisMeta(entry.meta);
            }}
            onRestart={() => {
              setAnalysisResult(null);
              setAppState(AppState.CAMERA);
            }}
          />
        </Suspense>
      )}
    </div>
  );
};

export default App;
