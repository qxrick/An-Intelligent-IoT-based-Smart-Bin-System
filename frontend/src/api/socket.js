// ── Socket.IO Client ──────────────────────────────────────────
// IMPORTANT: connectSocket() MUST be called once before getSocket() is used.
// Without it, socket stays null and all real-time events are silently lost.
import { io } from "socket.io-client";

let socket = null;

export const connectSocket = () => {
  // Already connected — return existing socket
  if (socket?.connected) {
    console.log("🔌 Socket already connected:", socket.id);
    return socket;
  }
  // Already created but not yet connected (reconnecting) — reuse it
  if (socket) return socket;

  console.log("🔌 Initializing Socket.IO connection…");
  socket = io("/", {
    transports: ["websocket", "polling"],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 10000,
  });

  socket.on("connect", () => {
    console.log("✅ Socket.IO connected — ID:", socket.id);
  });

  socket.on("disconnect", (reason) => {
    console.warn("⚠️ Socket.IO disconnected — reason:", reason);
  });

  socket.on("reconnect", (attempt) => {
    console.log("🔄 Socket.IO reconnected after", attempt, "attempt(s)");
  });

  socket.on("reconnect_error", (err) => {
    console.warn("❌ Socket.IO reconnect error:", err.message);
  });

  socket.on("connect_error", (err) => {
    console.warn("❌ Socket.IO connect error:", err.message);
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    console.log("🔌 Socket.IO manually disconnected");
  }
};

// Join a room (e.g. 'admin_dashboard', 'user_<id>')
export const joinRoom  = (room) => socket?.emit("join_room",  room);
export const leaveRoom = (room) => socket?.emit("leave_room", room);
