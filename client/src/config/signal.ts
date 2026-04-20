/**
 * Production builds must set `VITE_SIGNAL_URL` to the public HTTPS origin of the
 * Socket.IO server (no trailing slash). Vercel only hosts the static app; signaling
 * runs on Railway, Render, Fly, etc.
 */
export function getSignalServerUrl(): string | undefined {
  const raw = import.meta.env.VITE_SIGNAL_URL;
  if (typeof raw !== "string") return undefined;
  const t = raw.trim();
  if (!t) return undefined;
  return t.replace(/\/$/, "");
}

/** In dev, empty URL uses the Vite proxy to localhost. In prod, URL is required. */
export function hasSignalForProduction(): boolean {
  if (import.meta.env.DEV) return true;
  return Boolean(getSignalServerUrl());
}
