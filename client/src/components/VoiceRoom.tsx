import { useVoiceRoom } from "../hooks/useVoiceRoom";
import { ParticipantTile } from "./ParticipantTile";

type Props = {
  roomId: string;
  displayName: string;
  onLeave: () => void;
};

export function VoiceRoom({ roomId, displayName, onLeave }: Props) {
  const { status, localStream, muted, setMuted, remotes } = useVoiceRoom(
    roomId,
    displayName
  );
  const participantCount = remotes.length + 1;
  const members = [
    { id: "self", name: displayName, muted },
    ...remotes.map((r) => ({ id: r.id, name: r.displayName, muted: false })),
  ];

  const statusLabel =
    status.kind === "requesting-device"
      ? "Accessing microphone…"
      : status.kind === "connecting"
        ? "Connecting to room…"
        : status.kind === "error"
          ? status.message
          : null;

  return (
    <div className="voice-layout">
      <aside className="rail">
        <div className="guild active" title="Primary space">V</div>
        <div className="guild ghost" title="Team">T</div>
        <div className="guild ghost" title="Guests">G</div>
      </aside>

      <section className="main-col">
        <header className="channel-head">
          <div className="hash">#</div>
          <div className="channel-title">
            <span>studio-room</span>
            <span className="sep">/</span>
            <span className="room-chip">{roomId}</span>
          </div>
          <div className="channel-meta">
            Live room • {participantCount} participant{participantCount > 1 ? "s" : ""}
          </div>
        </header>

        <div className="room-shell">
          <aside className="channel-panel">
            <p className="panel-heading">Channels</p>
            <button type="button" className="channel-item active">
              <span className="channel-icon">#</span>
              Voice Lounge
            </button>
            <button type="button" className="channel-item">
              <span className="channel-icon">#</span>
              Client Room
            </button>
            <button type="button" className="channel-item">
              <span className="channel-icon">#</span>
              Team Sync
            </button>

            <p className="panel-heading sub">Quick Notes</p>
            <div className="note-card">Room code: {roomId}</div>
            <div className="note-card">Tip: keep mic close for cleaner voice.</div>
          </aside>

          <div className="stage">
            <div className="stage-header">
              <h2>Voice Lounge</h2>
              <p>Speak naturally. Everyone in this room can hear each other.</p>
            </div>
            <div className="tiles">
              <ParticipantTile
                name={displayName}
                self
                stream={localStream}
                muted={muted}
                status={statusLabel ?? undefined}
              />
              {remotes.map((r) => (
                <ParticipantTile
                  key={r.id}
                  name={r.displayName}
                  stream={r.stream}
                  status={!r.stream ? "Connecting…" : undefined}
                />
              ))}
            </div>

            {status.kind === "error" && (
              <div className="banner err">{status.message}</div>
            )}
          </div>

          <aside className="member-panel">
            <p className="panel-heading">Members</p>
            <div className="member-list">
              {members.map((m) => (
                <div key={m.id} className="member-row">
                  <span className="member-dot" />
                  <span className="member-name">
                    {m.name}
                    {m.id === "self" ? " (you)" : ""}
                  </span>
                  {m.muted && <span className="member-muted">Muted</span>}
                </div>
              ))}
            </div>

            <p className="panel-heading sub">Activity</p>
            <div className="activity-card">
              <h4>Session Status</h4>
              <p>{status.kind === "connected" ? "All systems ready" : "Syncing room state"}</p>
            </div>
            <div className="activity-card">
              <h4>Participants</h4>
              <p>{participantCount} currently in this room</p>
            </div>
          </aside>
        </div>

        <footer className="voice-bar">
          <div className="connection-pill" data-state={status.kind}>
            <span className="dot" />
            {status.kind === "connected" ? "Connected" : "Connecting..."}
          </div>
          <div className="voice-actions">
            <button
              type="button"
              className={`btn mute ${muted ? "active" : ""}`}
              onClick={() => setMuted(!muted)}
              title={muted ? "Unmute" : "Mute"}
            >
              {muted ? (
                <MicOffIcon />
              ) : (
                <MicIcon />
              )}
            </button>
            <button type="button" className="btn danger" onClick={onLeave}>
              Disconnect
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function MicIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="currentColor"
        d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"
      />
    </svg>
  );
}

function MicOffIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="currentColor"
        d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.17.17L18 14.35V11h2v6.35l2 2V11h-7.17zM12 19.35v1.96h2v-1.96C14.58 19.6 13.35 19 12 19c-1.35 0-2.58.6-3.35 1.54l1.41 1.41C10.9 21.48 11.43 21.35 12 21.35c.85 0 1.67-.25 2.35-.71L12 16.65V19.35zM4.17 5.71L1.39 2.93 0 4.32l2.76 2.76C2.16 8.23 1.5 9.85 1.5 11.5H3c0-1.24.32-2.43.93-3.47L4.17 5.71zM20.32 18.68l-3.26-3.26C17.84 14.93 17.3 14 16.7 13h-1.45c.4.61.75 1.27 1 2H19v2h-7.17l-2-2H5v-6.68L1.39 2.93 0 4.32l20.68 20.68 1.41-1.41-1.77-1.91zM9 5c0-.71.16-1.37.43-1.97L9 3v2z"
      />
    </svg>
  );
}
