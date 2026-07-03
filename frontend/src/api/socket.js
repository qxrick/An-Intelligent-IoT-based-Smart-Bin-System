// ── Socket.IO Client ──────────────────────────────────────────
import { io } from "socket.io-client";

let socket = null;

export const connectSocket = () => {
  if (socket?.connected) return socket;
  socket = io("/", {
    transports: ["websocket", "polling"],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
  });
  socket.on("connect", () => console.log("🔌 Socket connected:", socket.id));
  socket.on("disconnect", () => console.log("🔌 Socket disconnected"));
  socket.on("connect_error", (err) =>
    console.warn("Socket error:", err.message),
  );
  return socket;
};

export const getSocket = () => socket;
export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
};

// Join a room (e.g. 'admin_dashboard', 'user_<id>')
export const joinRoom = (room) => socket?.emit("join_room", room);
export const leaveRoom = (room) => socket?.emit("leave_room", room);
