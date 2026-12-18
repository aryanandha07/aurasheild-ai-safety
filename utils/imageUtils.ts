export function compressVideoFrame(
  video: HTMLVideoElement,
  maxDim = 1024,
  quality = 0.78
): string | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality).split(",")[1] || null;
}

export async function compressImageFile(
  file: File,
  maxDim = 1024,
  quality = 0.78
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode uploaded image."));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable.");
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", quality).split(",")[1] || "";
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function generateSampleSceneBase64(scene: "alley" | "transit" | "campus"): string {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 270;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const palettes = {
      alley: ["#090d16", "#1e293b", "#f59e0b"],
      transit: ["#0f172a", "#1e3a5f", "#22d3ee"],
      campus: ["#0b2239", "#134e4a", "#10b981"],
    };
    const [bg1, bg2, accent] = palettes[scene];
    const grad = ctx.createLinearGradient(0, 0, 480, 270);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 480, 270);
    ctx.fillStyle = accent;
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(`AURASHIELD SAMPLE: ${scene.toUpperCase()}`, 24, 140);
  }
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1] || "";
}
