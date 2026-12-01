# Deployment Guide: Vercel (Full Stack + Neon DB) & Static Mirrors (GitHub Pages / Render)

Shubh Nimantran uses one shared zero-build frontend across all hosts, with progressive backend APIs powered by **Vercel Serverless Functions** + **Neon PostgreSQL**:

| Platform | Role | Live URL | Runtime & Persistence |
|---|---|---|---|
| **Vercel** (Canonical Full-Stack) | Static frontend + `/api/*` Serverless Functions | `https://shubh-nimantran-ashen.vercel.app/` | Runs `/api/health`, `/api/invitations`, `/api/wishes`, and `/api/rsvp` backed by Neon PostgreSQL. |
| **GitHub Pages** | Zero-backend static mirror | `https://aakashsiwach.github.io/shubh-nimantran/` | Stateless `#i=` / `#g=` URL sharing, video studio, and browser-direct Gemini BYOK. |
| **Render** | Static mirror (`static_site`) | `https://shubh-nimantran-lxrf.onrender.com/` | Serves static HTML/CSS/JS only (no Node runtime; does not run `/api/*` or read `render.yaml` / `DATABASE_URL`). |

> **Optional Node Server on Render:** If you ever migrate `/api/*` off Vercel to a Render **Web Service**, [render.yaml](render.yaml) runs [server.js](server.js) (`npm start`). Do not deploy `DATABASE_URL` on a Render Static Site—Static Sites do not run Node code.

---

## 1. Deploy to Vercel (Canonical Production App + API)
1. Import the GitHub repository in Vercel with **Framework Preset** = `Other` and root directory `.`.
2. Vercel serves the static root using [vercel.json](vercel.json) security headers and deploys `/api/*.js` as Serverless Functions.
3. Verify `GET /api/health` returns `{"ok":true,"platform":"vercel","neonConfigured":true,...}`.

---

## 2. Provision & Migrate Neon PostgreSQL
1. Create a free PostgreSQL database in [Neon](https://neon.tech).
2. Run versioned migrations from PowerShell/Bash using your **owner** connection string (`MIGRATION_DATABASE_URL`):
   ```powershell
   $env:MIGRATION_DATABASE_URL = "postgresql://<owner_user>:<owner_password>@<neon-host>/<db>?sslmode=require"
   npm run migrate
   Remove-Item Env:MIGRATION_DATABASE_URL
   ```
   `scripts/migrate.js` acquires a lock row (`schema_migration_lock`), executes `db/migrations/001_initial.sql` and `002_security_rsvp_ratelimits.sql`, and verifies SHA-256 checksums in `schema_migrations`.
3. Create the least-privilege runtime role (`shubh_runtime`):
   - Edit `'REPLACE_WITH_STRONG_PASSWORD'` in [db/roles.sql](db/roles.sql) and run it once in the Neon SQL Editor as the owner role.
4. Set **Vercel → Settings → Environment Variables (Production)** `DATABASE_URL` to the pooled `shubh_runtime` connection string, then redeploy Vercel.

---

## 3. Cloud API Endpoints & Ownership Flows
- `GET /api/health` — Returns `{ ok, platform, neonConfigured, geminiConfigured }`.
- `POST /api/invitations` — Claims a new `?slug=` (returns a one-time 32-char `editToken` Host Recovery Key; duplicate slugs return `409`).
- `GET /api/invitations?slug=...` — Returns public config with `_editTokenHash` / `editToken` stripped.
- `PUT /api/invitations` & `DELETE /api/invitations?slug=...` — Updates or soft-unpublishes an invitation; requires `X-Edit-Token` verified via SHA-256 + `crypto.timingSafeEqual`.
- `GET /api/wishes?slug=...` & `POST /api/wishes` — Stores and reads approved guest blessings (rate-limited via `rate_limits`).
- `POST /api/rsvp` — Submits or updates (by phone) guest attendance, guest count (`0–25`), events, and dietary notes for published invitations.
- `GET /api/rsvp?slug=...` — Host-only summary and guest list (including phone numbers); requires valid `X-Edit-Token`.

Optional environment variables in [.env.example](.env.example): `ALLOWED_ORIGINS`, `RATE_LIMIT_FAIL_CLOSED`, and `GEMINI_API_KEY`.

---

## 4. Static Mirrors (GitHub Pages & Render Static Site)
1. Push to `main`.
2. GitHub Pages (`main` / `/ (root)`) and Render Static Site (`No build command`, publish directory `.`) serve the full UI cleanly.
3. Builder links (`#i=…`, `#g=…`), templates, 9:16 video export (`video.html`), and BYOK Gemini copy generation work offline from any server.

---

## 5. Future React / 3D Upgrades (GitHub Pages + Vercel Compatible)
1. **Zero-build ES Modules:** `<script type="module">` importing from `https://esm.sh/three@...` works across GitHub Pages, Render Static, and Vercel without a build step.
2. **Vite Build:** Keep `/api/*` at repo root for Vercel, output frontend to `dist/`, and publish `dist/` via `.github/workflows/pages.yml` for GitHub Pages.
