# AuraShield — AI-Powered Personal Safety Command

> **An industry-ready multimodal personal safety platform featuring a server-side Gemini Vision AI gateway, SHA-256 frame deduplication caching, client-side image compression, live GPS SOS telemetry, and multi-stage Docker deployment.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Multi--Stage-2496ED?style=for-the-badge&logo=docker&logoColor=white)

---

## Interface Preview

![AuraShield Command Interface](docs/images/aurashield_home.png)

---

## Architecture & Production Upgrades

```mermaid
flowchart LR
    CLIENT["React 19 + Tailwind v4 SPA<br/>Camera / Photo Upload / Sample Scenes<br/>Client-side JPEG Compression"] -->|"POST /api/analyze<br/>POST /api/sos"| API["Express 4 AI Gateway<br/>Rate Limiter + Security Headers"]
    API -->|"SHA-256 Frame Hash<br/>LRU + 10m TTL Cache"| CACHE["TtlCache&lt;AnalysisResult&gt;<br/>Zero Duplicate Inference"]
    API -->|"Server-Side Secret<br/>Structured JSON Schema"| GEMINI["Google Gemini 2.5 Flash<br/>(with Scenario Fallback)"]
```

### Key Engineering Improvements
- **Zero Client-Side Secret Exposure**: Moved `GEMINI_API_KEY` out of the browser Vite bundle (`vite.config.ts`) into a dedicated Express AI gateway (`server/app.ts`, `server/services/safetyAnalyzer.ts`).
- **SHA-256 Frame Caching & Image Compression**: Client-side canvas resizing (`utils/imageUtils.ts`, max `1024px` JPEG) shrinks payloads before upload, while server-side SHA-256 frame hashing + `TtlCache` eliminates duplicate Gemini inference calls.
- **Hardware & UX Resilience (`components/CameraScanner.tsx`)**: Fixed `MediaStream` cleanup leaks, added photo upload + 3 instant sample scenarios (*Dim Alley*, *Transit*, *Campus*) when camera access is unavailable, and persisted scan history in `localStorage`.
- **Actionable SOS Telemetry (`POST /api/sos`)**: Logs emergency dispatches with alert IDs, risk telemetry, and Google Maps GPS pins alongside one-click `tel:` dialing.
- **Self-Contained Production Bundle & CI**: Removed CDN Tailwind & `importmap`, code-split `SafetyDashboard`, added automated tests (`tests/server.test.ts`), multi-stage `Dockerfile`, `render.yaml`, and GitHub Actions CI.

---

## Quickstart

### 1. Local Development
```bash
git clone https://github.com/aryanandha07/aurasheild-ai-safety.git
cd aurasheild-ai-safety
npm install
cp .env.example .env   # Optional: add GEMINI_API_KEY for live Gemini vision analysis
npm run dev
```
Open **http://localhost:4000**. Without `GEMINI_API_KEY`, the server runs cleanly in deterministic simulation mode so all scan, upload, and SOS flows work out of the box.

### 2. Verify Typecheck, Tests & Production Build
```bash
npm run lint
npm test
npm run build
npm start
```

### 3. Docker / Render Deployment
```bash
docker compose up --build -d
```
Or deploy directly on [Render](https://render.com/) using the included [render.yaml](render.yaml) Blueprint (Docker runtime, `/api/health` check).

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service status, uptime, Gemini status, and SHA-256 frame cache stats |
| `POST` | `/api/analyze` | Validates MIME/size/base64, deduplicates by SHA-256, and returns structured safety assessment |
| `POST` | `/api/sos` | Logs emergency guardian dispatch with GPS coordinates and Google Maps URL |

---

## Disclaimer
AuraShield provides AI-assisted situational awareness and does not replace human judgment or local emergency services.
