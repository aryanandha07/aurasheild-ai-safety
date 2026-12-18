import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { createApp } from "./server/app.js";
import { loadConfig } from "./server/config.js";

function resolveClientDist(): string {
  const cwdDist = path.resolve(process.cwd(), "dist", "client");
  if (fs.existsSync(path.join(cwdDist, "index.html"))) {
    return cwdDist;
  }
  const scriptDir = path.dirname(path.resolve(process.argv[1] || process.cwd()));
  const siblingClient = path.join(scriptDir, "client");
  if (fs.existsSync(path.join(siblingClient, "index.html"))) {
    return siblingClient;
  }
  return cwdDist;
}

async function startServer(): Promise<void> {
  const config = loadConfig();
  const runningBundledServer = process.argv[1]?.endsWith("server.cjs") ?? false;
  const serveStatic = config.isProduction || runningBundledServer;

  const app = createApp({
    ...config,
    nodeEnv: serveStatic ? "production" : config.nodeEnv,
    isProduction: serveStatic,
  });

  if (!serveStatic) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const clientDist = resolveClientDist();
    app.use(
      "/assets",
      express.static(path.join(clientDist, "assets"), {
        maxAge: "1y",
        immutable: true,
      })
    );
    app.use(express.static(clientDist));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  app.listen(config.port, "0.0.0.0", () => {
    console.log(
      `AuraShield AI Safety running on http://0.0.0.0:${config.port} (${serveStatic ? "production" : config.nodeEnv})`
    );
  });
}

startServer().catch((err) => {
  console.error("Fatal error starting AuraShield server:", err);
  process.exit(1);
});
