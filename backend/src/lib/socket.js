import "dotenv/config";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import http from "http";
import express from "express";
import { getSessionCookieName } from "./utils.js";

const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

const userSocketMap = new Map();

function getCookieValue(cookieHeader, cookieName) {
  const prefix = `${cookieName}=`;
  const entry = String(cookieHeader || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));

  if (!entry) return null;
  try {
    return decodeURIComponent(entry.slice(prefix.length));
  } catch {
    return null;
  }
}

io.use((socket, next) => {
  try {
    const requestedAccountId = String(socket.handshake.auth?.accountId || "").trim();
    const cookieName = /^[a-f\d]{24}$/i.test(requestedAccountId)
      ? getSessionCookieName(requestedAccountId)
      : "jwt";
    const token = getCookieValue(socket.handshake.headers.cookie, cookieName);
    if (!token) return next(new Error("Unauthorized"));

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.userId) return next(new Error("Unauthorized"));
    if (
      requestedAccountId &&
      String(decoded.userId).toLowerCase() !== requestedAccountId.toLowerCase()
    ) {
      return next(new Error("Session does not match the selected account"));
    }

    socket.data.userId = String(decoded.userId);
    return next();
  } catch {
    return next(new Error("Unauthorized"));
  }
});

export function getReceiverSocketIds(userId) {
  return [...(userSocketMap.get(String(userId)) || [])];
}

io.on("connection", (socket) => {
  const userId = socket.data.userId;
  const sockets = userSocketMap.get(userId) || new Set();

  sockets.add(socket.id);
  userSocketMap.set(userId, sockets);
  io.emit("getOnlineUsers", [...userSocketMap.keys()]);

  socket.on("disconnect", () => {
    const currentSockets = userSocketMap.get(userId);
    currentSockets?.delete(socket.id);
    if (currentSockets?.size === 0) userSocketMap.delete(userId);
    io.emit("getOnlineUsers", [...userSocketMap.keys()]);
  });
});

export { io, app, server };
