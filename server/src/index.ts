import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";

const PORT = Number(process.env.PORT) || 3001;

/** Comma-separated browser origins allowed to connect (e.g. your Vercel URL). */
const clientOrigins = process.env.CLIENT_ORIGINS?.split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const corsOrigin: boolean | string[] =
  clientOrigins && clientOrigins.length > 0 ? clientOrigins : true;

const app = express();
app.use(cors({ origin: corsOrigin }));
app.get("/health", (_req, res) => res.json({ ok: true }));

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: { origin: corsOrigin },
  transports: ["websocket", "polling"],
});

type PeerInfo = { displayName: string; roomId: string };

const peerInfo = new Map<string, PeerInfo>();
const rooms = new Map<string, Set<string>>();

function addToRoom(roomId: string, socketId: string) {
  if (!rooms.has(roomId)) rooms.set(roomId, new Set());
  rooms.get(roomId)!.add(socketId);
}

function removeFromRoom(roomId: string, socketId: string) {
  const set = rooms.get(roomId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) rooms.delete(roomId);
}

io.on("connection", (socket) => {
  socket.on(
    "join-room",
    (
      payload: { roomId: string; displayName: string },
      ack?: (result: {
        error?: string;
        peers?: { id: string; displayName: string }[];
      }) => void
    ) => {
      const roomId = String(payload?.roomId ?? "").slice(0, 64).trim();
      const displayName = String(payload?.displayName ?? "User").slice(0, 32).trim() || "User";
      if (!roomId) {
        ack?.({ error: "Room id required" });
        return;
      }

      const existing = peerInfo.get(socket.id)?.roomId;
      if (existing && existing !== roomId) {
        socket.leave(`room:${existing}`);
        removeFromRoom(existing, socket.id);
        socket.to(`room:${existing}`).emit("peer-left", { peerId: socket.id });
      }

      peerInfo.set(socket.id, { displayName, roomId });
      socket.join(`room:${roomId}`);
      addToRoom(roomId, socket.id);

      const peersInRoom = [...(rooms.get(roomId) ?? [])].filter((id) => id !== socket.id);
      const peers = peersInRoom.map((id) => ({
        id,
        displayName: peerInfo.get(id)?.displayName ?? "User",
      }));

      socket.to(`room:${roomId}`).emit("peer-joined", {
        peerId: socket.id,
        displayName,
      });

      ack?.({ peers });
    }
  );

  socket.on(
    "signal",
    (msg: { to: string; type: string; data: unknown }) => {
      const target = String(msg?.to ?? "");
      if (!target) return;
      io.to(target).emit("signal", {
        from: socket.id,
        type: msg.type,
        data: msg.data,
      });
    }
  );

  socket.on("disconnect", () => {
    const info = peerInfo.get(socket.id);
    if (!info) return;
    const { roomId } = info;
    socket.to(`room:${roomId}`).emit("peer-left", { peerId: socket.id });
    removeFromRoom(roomId, socket.id);
    peerInfo.delete(socket.id);
  });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`[voice-chat] signaling on port ${PORT}`);
});
