# Deploying (Vercel + signaling host)

The **web UI** can live on **Vercel**. Real-time **Socket.IO signaling** cannot run as a long-lived WebSocket service on Vercel’s serverless runtime, so the small **Node server** in `server/` must run somewhere else (Railway, Render, Fly.io, a VPS, etc.).

You end up with:

1. **Vercel** — static SPA from `client/` (this repo root is configured via `vercel.json`).
2. **Signaling URL** — HTTPS origin of your Node app, passed to the frontend as `VITE_SIGNAL_URL`.

## 1) Deploy the signaling server (example: Render)

Render always pulls your **full GitHub repo**. You do **not** publish only the `server` folder—you tell Render to treat **`server`** as the service root so build and start commands run there (see [Monorepo support](https://docs.render.com/docs/monorepo-support)).

**Dashboard:** New Web Service → connect repo → **Settings → Build & Deploy → Root Directory** → enter **`server`** (no leading slash). Save; rebuild. Build command `npm install && npm run build` and start command `npm start` then execute **inside** `server/`.

**Blueprint:** This repo’s `render.yaml` sets `rootDir: server` on the web service so a Blueprint deploy does the same automatically.

1. Create a **Web Service** pointing at this repository.
2. **Root directory**: `server`
3. **Build command**: `npm install && npm run build`
4. **Start command**: `npm start`
5. **Environment variables**:
   - `CLIENT_ORIGINS` — comma-separated list of allowed browser origins, e.g.  
     `https://your-app.vercel.app,https://your-app-git-main-yourname.vercel.app`  
     Include preview URLs if you use them. Omit only for local tests (default behavior allows any origin when unset).
6. Note the public **HTTPS URL** (e.g. `https://voice-chat-xxxx.onrender.com`). That is your **signal origin** (no trailing slash).

Deploying to **Railway** or **Fly** is similar: run `npm start` from `server/` after `npm run build`, set `CLIENT_ORIGINS`, and use the public URL.

## 2) Deploy the frontend on Vercel

1. Import this repo into Vercel (framework can stay **Other**; `vercel.json` already sets build/output).
2. **Environment variables** (Production + Preview as needed):
   - `VITE_SIGNAL_URL` = your signaling HTTPS origin, e.g. `https://voice-chat-xxxx.onrender.com`
3. Redeploy after changing env vars (`VITE_*` is baked in at build time).

Open your Vercel URL, pick a room code, and have others open the **same** Vercel URL with the **same** room code. Voice still flows **peer-to-peer** (WebRTC); the remote server only helps peers find each other.

## 3) Optional: TURN

For users behind strict NAT or symmetric firewalls, add a **TURN** service and extend `client/src/webrtc/ice.ts`. The signaling host does not replace TURN.
