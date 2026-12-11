# Deployment (free, auto-deploy on push)

Production = **Vercel** (frontend, Hobby plan) + **Render** (backend, Free plan).
Both tiers are $0 and need **no credit/debit card**. After the one-time setup
below, every push to `main` on GitHub deploys both automatically
(`render.yaml` sets `autoDeployTrigger: commit`; Vercel deploys `main` via its
GitHub integration, pinned in `apps/web/vercel.json`).

## One-time setup — backend (Render)

1. Sign up at <https://dashboard.render.com> with GitHub (free Hobby workspace).
2. **New → Blueprint** → select `NewRookie1/RAG` → **Apply**.
   Render reads [`render.yaml`](render.yaml) and prompts for:
   - `GEMINI_API_KEY` — your key from Google AI Studio (secret, dashboard only)
   - `CORS_ORIGINS` — your Vercel domain from Step 2, e.g. `https://seekwell.vercel.app`
     (no trailing slash). You can enter a placeholder now and edit it in
     Settings → Environment after Step 2.
3. Wait for the first deploy, then verify:
   `https://seekwell-api.onrender.com/api/v1/health` returns `"status": "ok"`.

Render settings come from the blueprint: Python 3.12, root `services/api`,
free plan (512 MB RAM), health check `/api/v1/health`, auto-deploy on commit.

## One-time setup — frontend (Vercel)

1. Sign up at <https://vercel.com/new> with GitHub (free Hobby plan).
2. Import `NewRookie1/RAG`, then set **Root Directory** to `apps/web`.
3. Add Environment Variable (Production):

   ```env
   NEXT_PUBLIC_API_URL=https://seekwell-api.onrender.com
   ```

   Use the actual Render URL from Step 1, with no trailing slash.
4. **Deploy**. Copy the production domain (e.g. `https://seekwell.vercel.app`).
5. Put that exact domain into Render’s `CORS_ORIGINS` (Settings → Environment)
   and save — Render redeploys the backend; the frontend needs no change.

## Day-to-day

- Push to `main` → Vercel redeploys the frontend and Render redeploys the API.
- Change `NEXT_PUBLIC_API_URL` in Vercel → redeploy the frontend for it to apply.
- Change Render env vars → Render redeploys the backend automatically on save.

## Free-tier limits (important)

- **Render sleeps after 15 min idle** (~1 min to wake on the next request).
  The repo includes `.github/workflows/keep-alive.yml`, which pings
  `/api/v1/health` every 10 minutes to keep it awake (GitHub cron can
  occasionally delay, so for stricter uptime also add that URL as a
  5-minute HTTP monitor in UptimeRobot's free plan). Staying always-on
  uses ~720 of the 750 free instance-hours/month.
- **Filesystem is ephemeral on free**: uploaded PDFs and the FAISS index in
  `data/` are lost when the service spins down/restarts/redeploys — re-upload
  after a wake. Persistent disks are paid; this setup intentionally adds none.
- **512 MB RAM**: keep uploaded PDFs reasonably sized.
- **Gemini** runs on your own AI Studio key’s free quota/rate limits. The key
  lives only in Render env vars — never in Git, never in a `NEXT_PUBLIC_` var.
