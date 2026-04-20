import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { getSignalServerUrl } from "../config/signal";
import { buildAudioConstraints } from "../webrtc/audioConstraints";
import { RTC_PEER_CONFIG } from "../webrtc/ice";

export type RemoteParticipant = {
  id: string;
  displayName: string;
  stream: MediaStream | null;
};

type Status =
  | { kind: "idle" }
  | { kind: "requesting-device" }
  | { kind: "connecting" }
  | { kind: "connected" }
  | { kind: "error"; message: string };

export function useVoiceRoom(roomId: string, displayName: string) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [remotes, setRemotes] = useState<RemoteParticipant[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const displayNamesRef = useRef<Map<string, string>>(new Map());
  const iceQueuesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);

  const flushIce = useCallback(async (peerId: string) => {
    const pc = pcsRef.current.get(peerId);
    if (!pc?.remoteDescription) return;
    const q = iceQueuesRef.current.get(peerId) ?? [];
    iceQueuesRef.current.set(peerId, []);
    for (const c of q) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        /* ignore stale */
      }
    }
  }, []);

  const addRemoteIce = useCallback(
    async (peerId: string, cand: RTCIceCandidateInit) => {
      const pc = pcsRef.current.get(peerId);
      if (!pc?.remoteDescription) {
        const q = iceQueuesRef.current.get(peerId) ?? [];
        q.push(cand);
        iceQueuesRef.current.set(peerId, q);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        /* ignore */
      }
    },
    []
  );

  const removeParticipant = useCallback((peerId: string) => {
    displayNamesRef.current.delete(peerId);
    setRemotes((prev) => prev.filter((p) => p.id !== peerId));
    const pc = pcsRef.current.get(peerId);
    if (pc) {
      pc.close();
      pcsRef.current.delete(peerId);
    }
    iceQueuesRef.current.delete(peerId);
  }, []);

  const upsertRemoteStream = useCallback((peerId: string, stream: MediaStream) => {
    setRemotes((prev) => {
      const name = displayNamesRef.current.get(peerId) ?? "User";
      const others = prev.filter((p) => p.id !== peerId);
      return [...others, { id: peerId, displayName: name, stream }];
    });
  }, []);

  const getOrCreatePc = useCallback(
    (peerId: string) => {
      const existing = pcsRef.current.get(peerId);
      if (existing) return existing;

      const stream = localStreamRef.current;
      if (!stream) throw new Error("Local stream not ready");

      const pc = new RTCPeerConnection(RTC_PEER_CONFIG);

      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      pc.onicecandidate = (ev) => {
        const s = socketRef.current;
        if (!s || !ev.candidate) return;
        s.emit("signal", {
          to: peerId,
          type: "ice-candidate",
          data: ev.candidate.toJSON(),
        });
      };

      pc.ontrack = (ev) => {
        const ms = ev.streams[0] ?? null;
        if (ms) upsertRemoteStream(peerId, ms);
      };

      pcsRef.current.set(peerId, pc);
      return pc;
    },
    [upsertRemoteStream]
  );

  const negotiate = useCallback(
    async (peerId: string) => {
      const self = socketRef.current?.id;
      if (!self) return;

      getOrCreatePc(peerId);
      // One offer per pair: lexicographically smaller id is polite and creates the offer
      if (self >= peerId) return;

      const pc = getOrCreatePc(peerId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socketRef.current?.emit("signal", {
        to: peerId,
        type: "offer",
        data: offer,
      });
    },
    [getOrCreatePc]
  );

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setStatus({ kind: "requesting-device" });
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: buildAudioConstraints(),
          video: false,
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Microphone access denied";
        setStatus({ kind: "error", message });
        return;
      }

      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      setStatus({ kind: "connecting" });

      const signalUrl = getSignalServerUrl();
      const socket = io(signalUrl, {
        path: "/socket.io",
        transports: ["websocket", "polling"],
        autoConnect: true,
      });
      socketRef.current = socket;

      socket.on("signal", async (msg: { from: string; type: string; data: unknown }) => {
        const from = msg.from;
        if (msg.type === "offer" && msg.data) {
          const pc = getOrCreatePc(from);
          await pc.setRemoteDescription(
            new RTCSessionDescription(msg.data as RTCSessionDescriptionInit)
          );
          await flushIce(from);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit("signal", {
            to: from,
            type: "answer",
            data: answer,
          });
        } else if (msg.type === "answer" && msg.data) {
          const pc = pcsRef.current.get(from);
          if (!pc) return;
          await pc.setRemoteDescription(
            new RTCSessionDescription(msg.data as RTCSessionDescriptionInit)
          );
          await flushIce(from);
        } else if (msg.type === "ice-candidate" && msg.data) {
          await addRemoteIce(from, msg.data as RTCIceCandidateInit);
        }
      });

      socket.on("connect", () => {
        setSelfId(socket.id ?? null);
        socket.emit(
          "join-room",
          { roomId, displayName },
          (res: {
            error?: string;
            peers?: { id: string; displayName: string }[];
          }) => {
            if (res.error) {
              setStatus({ kind: "error", message: res.error });
              return;
            }
            const peers = res.peers ?? [];
            peers.forEach((p) => displayNamesRef.current.set(p.id, p.displayName));
            setRemotes(
              peers.map((p) => ({
                id: p.id,
                displayName: p.displayName,
                stream: null,
              }))
            );
            setStatus({ kind: "connected" });
            peers.forEach((p) => void negotiate(p.id));
          }
        );
      });

      socket.on("peer-joined", (payload: { peerId: string; displayName: string }) => {
        displayNamesRef.current.set(payload.peerId, payload.displayName);
        setRemotes((prev) => {
          if (prev.some((p) => p.id === payload.peerId)) return prev;
          return [
            ...prev,
            { id: payload.peerId, displayName: payload.displayName, stream: null },
          ];
        });
        void negotiate(payload.peerId);
      });

      socket.on("peer-left", (payload: { peerId: string }) => {
        removeParticipant(payload.peerId);
      });
    }

    void run();

    return () => {
      cancelled = true;
      const s = socketRef.current;
      if (s) {
        s.removeAllListeners();
        s.disconnect();
        socketRef.current = null;
      }
      pcsRef.current.forEach((pc) => pc.close());
      pcsRef.current.clear();
      iceQueuesRef.current.clear();
      displayNamesRef.current.clear();
      setRemotes([]);
      setSelfId(null);
      const ls = localStreamRef.current;
      if (ls) {
        ls.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      setLocalStream(null);
      setStatus({ kind: "idle" });
    };
  }, [
    roomId,
    displayName,
    addRemoteIce,
    flushIce,
    getOrCreatePc,
    negotiate,
    removeParticipant,
  ]);

  const setMutedState = useCallback(
    (m: boolean) => {
      setMuted(m);
      const stream = localStreamRef.current;
      stream?.getAudioTracks().forEach((t) => {
        t.enabled = !m;
      });
    },
    []
  );

  return {
    status,
    localStream,
    muted,
    setMuted: setMutedState,
    selfId,
    remotes,
  };
}
