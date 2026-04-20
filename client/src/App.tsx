import { useMemo, useState } from "react";
import { VoiceRoom } from "./components/VoiceRoom";
import { hasSignalForProduction } from "./config/signal";

function randomRoom(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

export default function App() {
  const [step, setStep] = useState<"join" | "voice">("join");
  const [displayName, setDisplayName] = useState(() => {
    try {
      return localStorage.getItem("vc:name") ?? "";
    } catch {
      return "";
    }
  });
  const [roomId, setRoomId] = useState(() => randomRoom());

  const trimmedName = displayName.trim();
  const trimmedRoom = roomId.trim().toLowerCase();

  const signalReady = hasSignalForProduction();
  const canJoin =
    signalReady && trimmedName.length >= 1 && trimmedRoom.length >= 2;

  const joinLabel = useMemo(() => {
    if (!signalReady) return "Configure signaling URL";
    if (!trimmedName || trimmedRoom.length < 2) return "Enter name & room";
    return "Join voice channel";
  }, [canJoin]);

  function persistAndJoin() {
    if (!canJoin) return;
    try {
      localStorage.setItem("vc:name", trimmedName);
    } catch {
      /* ignore */
    }
    setStep("voice");
  }

  if (step === "voice" && canJoin) {
    return (
      <VoiceRoom
        roomId={trimmedRoom}
        displayName={trimmedName}
        onLeave={() => setStep("join")}
      />
    );
  }

  return (
    <div className="gate">
      <div className="gate-card">
        <p className="eyebrow">Voice quality lab</p>
        <h1>Discord-style voice demo</h1>
        <p className="lede">
          Share this page with others using the same room code. Audio uses WebRTC (Opus); the
          lightweight Socket.IO server only exchanges connection metadata (not your voice).
        </p>

        {!signalReady && (
          <div className="banner deploy">
            Production build is missing{" "}
            <code className="inline-code">VITE_SIGNAL_URL</code>. Set it in Vercel (or your
            host) to the public HTTPS URL of the signaling API, then redeploy. See{" "}
            <code className="inline-code">DEPLOY.md</code> in the repo.
          </div>
        )}

        <label className="field">
          <span>Display name</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Alex"
            autoComplete="nickname"
          />
        </label>

        <label className="field">
          <span>Room code</span>
          <div className="row">
            <input
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="demo-room"
              spellCheck={false}
            />
            <button
              type="button"
              className="btn ghost"
              onClick={() => setRoomId(randomRoom())}
            >
              New code
            </button>
          </div>
        </label>

        <button
          type="button"
          className="btn primary full"
          disabled={!canJoin}
          onClick={persistAndJoin}
        >
          {joinLabel}
        </button>

        <p className="fineprint">
          Allow microphone access when prompted. Strict firewalls may need a TURN server; small
          groups use full-mesh WebRTC.
        </p>
      </div>
    </div>
  );
}
