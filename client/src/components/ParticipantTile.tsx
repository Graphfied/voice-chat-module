import { useEffect, useRef } from "react";
import { useSpeakingLevel } from "../hooks/useSpeakingLevel";

type Props = {
  name: string;
  self?: boolean;
  stream: MediaStream | null;
  muted?: boolean;
  status?: string;
};

export function ParticipantTile({ name, self, stream, muted, status }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const level = useSpeakingLevel(stream, Boolean(muted));

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !stream) return;
    el.srcObject = stream;
    void el.play().catch(() => {
      /* autoplay policy: user gesture already used for getUserMedia */
    });
  }, [stream]);

  const glow = Math.min(1, level * 1.4);
  const ring = self
    ? `0 0 0 2px rgba(88, 101, 242, ${0.35 + glow * 0.45})`
    : `0 0 0 2px rgba(35, 165, 89, ${0.2 + glow * 0.55})`;
  const pulseScale = 1 + glow * 0.35;
  const pulseOpacity = 0.2 + glow * 0.55;

  return (
    <div className="tile" style={{ boxShadow: ring }}>
      <div className="avatar-wrap">
        <span
          className="speaking-pulse"
          style={{
            transform: `scale(${pulseScale})`,
            opacity: pulseOpacity,
          }}
          aria-hidden
        />
        <div className="avatar" aria-hidden>
          {name.slice(0, 1).toUpperCase()}
        </div>
      </div>
      <div className="meta">
        <div className="name">
          {name}
          {self && <span className="badge">You</span>}
        </div>
        {status && <div className="sub">{status}</div>}
      </div>
      {/* Local playback muted to avoid feedback; remote tiles play their stream */}
      <audio ref={audioRef} autoPlay playsInline muted={Boolean(self)} />
    </div>
  );
}
