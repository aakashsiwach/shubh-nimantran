# Dual Deployment Guide: GitHub Pages + Vercel + Neon Free DB

Shubh Nimantran is structured so the **exact same repository** deploys across **GitHub Pages**, **Vercel**, and **Render**:

- **GitHub Pages** serves the static root (`index.html`, `builder.html`, `invite.html`, `group.html`, `video.html`, `wedding-invite.html`, `assets/*`) with zero build step and zero server cost.
- **Vercel** serves the same static site **plus** Node.js Serverless Functions under `/api/*` for **Neon PostgreSQL** persistence.
- **Render** runs [server.js](server.js) (`npm start`, configured via [render.yaml](render.yaml)) serving the exact same static site + `/api/*` routes.

---

## 1. Deploy to GitHub Pages (Static)
1. Push to `main`.
2. In GitHub **Settings → Pages**, select **Deploy from a branch** → `main` / `/ (root)`.
3. Client-side sharing (`#i=…`, `#g=…`), WhatsApp wishes, and Gemini BYOK (`v1/interactions`) work with no backend.

## 2. Deploy to Vercel (Static + Serverless API)
1. Import the GitHub repository in [Vercel](https://vercel.com/new).
2. Leave **Framework Preset** as `Other` and **Output Directory** blank (root static serving via [vercel.json](vercel.json)).
3. Click **Deploy**.
4. Verify `/api/health` returns `{"ok":true,"platform":"vercel",...}`.

## 3. Connect Neon Free PostgreSQL
1. Create a free database at [Neon](https://neon.tech).
2. Open the **Neon SQL Editor** and run [db/schema.sql](db/schema.sql) to create `invitations`, `guest_wishes`, and `guest_photos`.
3. Copy your Neon pooled connection string (`postgres://...`) and add it in Vercel:
   - **Project Settings → Environment Variables → `DATABASE_URL`**
4. Redeploy on Vercel. Now:
   - `GET /api/health` reports `"neonConfigured": true`.
   - `POST /api/wishes` and `GET /api/wishes?slug=...` persist guest wishes in Neon (used automatically by `wedding-invite.html` when hosted on Vercel, falling back to WhatsApp on GitHub Pages).
   - `POST /api/invitations` and `GET /api/invitations?slug=...` save/load invitation configs in Neon for clean short URLs.

## 4. Using React or 3D Libraries (Three.js / R3F) on Both GitHub Pages & Vercel
If you add React or 3D scenes later, you have two compatible paths:
1. **Zero-build ES Modules (works identically on GitHub Pages & Vercel without a bundler):**
   Use `<script type="module">` with `esm.sh` imports (for example, `import * as THREE from "https://esm.sh/three@0.170.0"`).
2. **Vite / React + Three.js Build (recommended for full React + R3F apps):**
   Keep `/api/*` at the repo root for Vercel, build the frontend into `dist/` via `vite build`, set Vercel's output directory to `dist`, and add a GitHub Actions Pages workflow (`.github/workflows/pages.yml`) that runs `npm run build` and publishes `dist/` to GitHub Pages.
