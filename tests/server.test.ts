import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { createApp } from "../server/app.js";
import { TtlCache } from "../server/services/cache.js";

const SAMPLE_JPEG_B64 = Buffer.from("fake-jpeg-frame-bytes-001").toString("base64");

test("TtlCache evicts LRU entries and respects TTL expiration", async () => {
  const cache = new TtlCache<string>(2, 200);
  cache.set("k1", "v1");
  cache.set("k2", "v2");
  assert.equal(cache.get("k1"), "v1");
  cache.set("k3", "v3"); // evicts k2
  assert.equal(cache.get("k2"), undefined);
  assert.equal(cache.get("k1"), "v1");

  cache.set("exp", "soon", 20);
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(cache.get("exp"), undefined);
});

async function withServer(
  run: (baseUrl: string) => Promise<void>,
  overrides?: Parameters<typeof createApp>[0]
) {
  const app = createApp({
    geminiApiKey: "",
    maxImageBytes: 50_000,
    rateLimitMax: 10,
    rateLimitWindowMs: 60_000,
    ...overrides,
  });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test("GET /api/health returns service diagnostics and security headers", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-powered-by"), null);

    const body = (await res.json()) as any;
    assert.equal(body.status, "ok");
    assert.equal(body.geminiConfigured, false);
    assert.ok(body.frameCache);
  });
});

test("POST /api/analyze validates MIME/base64/size and caches identical frames by SHA-256", async () => {
  await withServer(async (baseUrl) => {
    const badMime = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: SAMPLE_JPEG_B64, mimeType: "application/pdf" }),
    });
    assert.equal(badMime.status, 400);

    const first = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: SAMPLE_JPEG_B64, mimeType: "image/jpeg", sceneHint: "alley" }),
    });
    assert.equal(first.status, 200);
    const firstData = (await first.json()) as any;
    assert.equal(firstData.result.riskLevel, "High");
    assert.equal(firstData.meta.mode, "simulation");
    assert.equal(firstData.meta.cached, false);

    const second = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: SAMPLE_JPEG_B64, mimeType: "image/jpeg", sceneHint: "alley" }),
    });
    assert.equal(second.status, 200);
    const secondData = (await second.json()) as any;
    assert.equal(secondData.meta.cached, true);
    assert.equal(secondData.meta.frameHash, firstData.meta.frameHash);
  });
});

test("POST /api/sos validates fields and generates alertId + Google Maps pin", async () => {
  await withServer(async (baseUrl) => {
    const bad = await fetch(`${baseUrl}/api/sos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactName: "Alex" }),
    });
    assert.equal(bad.status, 400);

    const ok = await fetch(`${baseUrl}/api/sos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contactName: "Alex",
        contactPhone: "+15551234567",
        latitude: 12.9716,
        longitude: 77.5946,
        riskLevel: "High",
        safeScore: 42,
      }),
    });
    assert.equal(ok.status, 201);
    const data = (await ok.json()) as any;
    assert.match(data.alertId, /^SOS-/);
    assert.match(data.location.mapsUrl, /maps\.google\.com/);
  });
});

test("Rate limiter returns 429 when scan quota is exceeded", async () => {
  await withServer(
    async (baseUrl) => {
      const payload = JSON.stringify({ image: SAMPLE_JPEG_B64, sceneHint: "campus" });
      const r1 = await fetch(`${baseUrl}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      const r2 = await fetch(`${baseUrl}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 429);
      assert.ok(r2.headers.get("retry-after"));
    },
    { rateLimitMax: 1, rateLimitWindowMs: 60_000 }
  );
});
