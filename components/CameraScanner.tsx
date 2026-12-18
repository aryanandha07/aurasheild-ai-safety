import React, { useEffect, useRef, useState } from "react";
import { ImageUp, MapPin, ScanLine, Settings, Sparkles } from "lucide-react";
import {
  compressImageFile,
  compressVideoFrame,
  generateSampleSceneBase64,
} from "../utils/imageUtils";

interface CameraScannerProps {
  onScan: (base64Image: string, sceneHint?: string) => void;
  onEditContact: () => void;
  locationStatus: string;
}

const CameraScanner: React.FC<CameraScannerProps> = ({
  onScan,
  onEditContact,
  locationStatus,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cameraError, setCameraError] = useState<string>("");
  const [isReady, setIsReady] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera API unavailable in this browser. Upload an image or run a sample scene.");
        return;
      }
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          setIsReady(true);
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            "Camera access unavailable or denied. You can still upload a photo or test a sample scene below."
          );
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleCapture = () => {
    if (!videoRef.current) return;
    const base64 = compressVideoFrame(videoRef.current);
    if (base64) {
      onScan(base64);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const base64 = await compressImageFile(file);
      if (base64) {
        onScan(base64);
      }
    } catch (err: any) {
      setCameraError(err?.message || "Failed to read selected image.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSample = (scene: "alley" | "transit" | "campus") => {
    const base64 = generateSampleSceneBase64(scene);
    onScan(base64, scene);
  };

  return (
    <div className="relative h-full w-full bg-slate-950 overflow-hidden flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileUpload}
        className="hidden"
      />

      {!cameraError ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.12),transparent_65%)]">
          <div className="max-w-md bg-slate-900/80 border border-slate-800 rounded-2xl p-6 backdrop-blur-md">
            <p className="text-cyan-400 font-tech text-sm tracking-widest uppercase mb-2">
              OPTICAL INPUT STANDBY
            </p>
            <p className="text-slate-300 text-sm mb-5">{cameraError}</p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <ImageUp size={18} /> Upload Environment Photo
            </button>
          </div>
        </div>
      )}

      {/* Holographic HUD Overlay */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.08)_1px,transparent_1px)] bg-[size:40px_40px] opacity-25" />
        <div className="absolute left-0 right-0 h-1 bg-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.8)] animate-scan opacity-75" />
        <div className="absolute top-14 left-6 w-12 h-12 border-l-2 border-t-2 border-cyan-500/60 rounded-tl-xl" />
        <div className="absolute top-14 right-6 w-12 h-12 border-r-2 border-t-2 border-cyan-500/60 rounded-tr-xl" />
      </div>

      {/* Top Status Bar */}
      <div className="absolute top-4 left-0 right-0 px-5 flex flex-wrap justify-between items-center gap-2 z-10">
        <div className="bg-black/65 backdrop-blur-md border border-cyan-500/30 text-cyan-400 px-3 py-1 rounded-full text-xs font-tech tracking-wider flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${isReady ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
          {isReady ? "LIVE OPTICAL FEED" : "UPLOAD / SAMPLE READY"}
        </div>

        <div className="flex items-center gap-2">
          {locationStatus && (
            <div className="bg-black/65 backdrop-blur-md border border-emerald-500/30 text-emerald-400 px-3 py-1 rounded-full text-xs font-tech tracking-wider flex items-center gap-1.5">
              <MapPin size={12} />
              {locationStatus}
            </div>
          )}
          <button
            type="button"
            onClick={onEditContact}
            className="bg-black/65 backdrop-blur-md border border-slate-700 hover:border-cyan-500/50 text-slate-300 px-3 py-1 rounded-full text-xs flex items-center gap-1.5 cursor-pointer transition"
            title="Edit Emergency Contact"
          >
            <Settings size={12} /> Contact
          </button>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="absolute bottom-0 left-0 right-0 pb-6 pt-12 px-4 bg-gradient-to-t from-black via-black/90 to-transparent flex flex-col items-center gap-4 z-20">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
          >
            <ImageUp size={14} className="text-cyan-400" /> Upload Photo
          </button>
          <button
            type="button"
            onClick={() => handleSample("alley")}
            className="px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
          >
            <Sparkles size={13} /> Sample: Dim Alley
          </button>
          <button
            type="button"
            onClick={() => handleSample("transit")}
            className="px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
          >
            <Sparkles size={13} /> Sample: Transit
          </button>
          <button
            type="button"
            onClick={() => handleSample("campus")}
            className="px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
          >
            <Sparkles size={13} /> Sample: Campus
          </button>
        </div>

        {!cameraError && (
          <button
            type="button"
            onClick={handleCapture}
            disabled={!isReady}
            className="group relative flex items-center justify-center cursor-pointer disabled:opacity-40"
            title="Capture & Analyze Environment"
          >
            <div className="w-18 h-18 bg-cyan-500/15 backdrop-blur-sm border-2 border-cyan-400 rounded-full flex items-center justify-center shadow-[0_0_25px_rgba(34,211,238,0.4)] group-hover:bg-cyan-400 group-hover:text-black transition-all">
              <ScanLine size={28} />
            </div>
          </button>
        )}
      </div>
    </div>
  );
};

export default CameraScanner;
