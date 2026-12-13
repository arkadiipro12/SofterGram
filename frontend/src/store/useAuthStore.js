import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";
import { io } from "socket.io-client";

const BASE_URL = import.meta.env.MODE === "development" ? "http://localhost:5001" : window.location.origin;
const getErrorMessage = (error, fallback) => error?.response?.data?.message || error?.message || fallback;

export const useAuthStore = create((set, get) => ({
  authUser: null,
  isSigningUp: false,
  isLoggingIn: false,
  isUpdatingProfile: false,
  isCheckingAuth: true,
  onlineUsers: [],
  socket: null,

  checkAuth: async () => {
    try {
      const res = await axiosInstance.get("/auth/check");
      set({ authUser: res.data });
      get().connectSocket();
    } catch (error) {
      set({ authUser: null });
      get().disconnectSocket();
      if (error?.response?.status !== 401) console.error("Error in checkAuth:", error);
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  signup: async (data) => {
    set({ isSigningUp: true });
    try {
      const res = await axiosInstance.post("/auth/signup", data);
      set({ authUser: res.data });
      toast.success("Account created successfully");
      get().connectSocket();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not create account"));
      return false;
    } finally {
      set({ isSigningUp: false });
    }
  },

  login: async (data) => {
    set({ isLoggingIn: true });
    try {
      const res = await axiosInstance.post("/auth/login", data);
      set({ authUser: res.data });
      toast.success("Logged in successfully");
      get().connectSocket();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not sign in"));
      return false;
    } finally {
      set({ isLoggingIn: false });
    }
  },

  logout: async () => {
    try {
      await axiosInstance.post("/auth/logout");
      get().disconnectSocket();
      set({ authUser: null, onlineUsers: [] });
      toast.success("Logged out successfully");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not log out"));
    }
  },

  updateProfile: async (data) => {
    set({ isUpdatingProfile: true });
    try {
      const res = await axiosInstance.put("/auth/update-profile", data);
      set({ authUser: res.data });
      toast.success("Profile updated successfully");
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not update profile"));
      return false;
    } finally {
      set({ isUpdatingProfile: false });
    }
  },

  linkTelegram: async (payload) => {
    try {
      const res = await axiosInstance.post("/auth/telegram/link", payload);
      set({ authUser: res.data });
      toast.success("Telegram account linked");
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not link Telegram"));
      return false;
    }
  },

  unlinkTelegram: async () => {
    try {
      const res = await axiosInstance.delete("/auth/telegram/link");
      set({ authUser: res.data });
      toast.success("Telegram account unlinked");
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not unlink Telegram"));
      return false;
    }
  },

  connectSocket: () => {
    const { authUser, socket } = get();
    if (!authUser?._id || socket) return;

    const nextSocket = io(BASE_URL, {
      withCredentials: true,
      reconnection: true,
    });

    nextSocket.on("getOnlineUsers", (userIds) => set({ onlineUsers: userIds }));
    nextSocket.on("connect_error", (error) => {
      console.error("Socket connection error:", error.message);
    });
    nextSocket.on("disconnect", () => set({ onlineUsers: [] }));
    set({ socket: nextSocket });
  },

  disconnectSocket: () => {
    const socket = get().socket;
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
      set({ socket: null, onlineUsers: [] });
    }
  },
}));
