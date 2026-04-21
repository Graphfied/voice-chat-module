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
    if (!signalReady) return "Service is not ready";
    if (!trimmedName || trimmedRoom.length < 2) return "Enter name & room";
    return "Join voice channel";
  }, [signalReady, trimmedName, trimmedRoom.length]);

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
        <p className="eyebrow">Team Call Space</p>
        <h1>Join the voice room</h1>
        <p className="lede">
          Share this page with your client and join the same room code to start a live call.
        </p>

        {!signalReady && (
          <div className="banner deploy">
            Voice service is temporarily unavailable. Please contact support and try again.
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
          Please allow microphone access when your browser prompts for permission.
        </p>
      </div>
    </div>
  );
}
