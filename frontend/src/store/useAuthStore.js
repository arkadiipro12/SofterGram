import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";
import { io } from "socket.io-client";

const BASE_URL = import.meta.env.MODE === "development" ? "http://localhost:5001" : window.location.origin;
const ACCOUNT_STORAGE_KEY = "softergram_accounts_v1";
const ACTIVE_ACCOUNT_STORAGE_KEY = "softergram_active_account_v1";
const getErrorMessage = (error, fallback) => error?.response?.data?.message || error?.message || fallback;

function readAccounts() {
  try {
    const value = JSON.parse(window.localStorage.getItem(ACCOUNT_STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value.filter((account) => account && /^[a-f\d]{24}$/i.test(account._id)) : [];
  } catch {
    return [];
  }
}

function readActiveAccountId() {
  try {
    return window.localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function writeAccounts(accounts) {
  try {
    window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Account sessions remain on the server as HttpOnly cookies.
  }
}

function writeActiveAccountId(accountId) {
  try {
    if (accountId) {
      window.localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, accountId);
    } else {
      window.localStorage.removeItem(ACTIVE_ACCOUNT_STORAGE_KEY);
    }
  } catch {
    // The account can still be used during this page session.
  }
}

function rememberAccount(user) {
  const account = {
    _id: String(user._id),
    username: user.username,
    fullName: user.fullName,
    profilePic: user.profilePic || "",
    role: user.role || "user",
  };
  const accounts = readAccounts().filter((item) => item._id !== account._id);
  accounts.unshift(account);
  writeAccounts(accounts);
  writeActiveAccountId(account._id);
  return { accounts, activeAccountId: account._id };
}

export const useAuthStore = create((set, get) => ({
  authUser: null,
  accounts: readAccounts(),
  activeAccountId: readActiveAccountId(),
  isSigningUp: false,
  isLoggingIn: false,
  isUpdatingProfile: false,
  isCheckingAuth: true,
  onlineUsers: [],
  socket: null,

  checkAuth: async () => {
    try {
      const res = await axiosInstance.get("/auth/check");
      const remembered = rememberAccount(res.data);
      set({
        authUser: res.data,
        accounts: remembered.accounts,
        activeAccountId: remembered.activeAccountId,
      });
      get().connectSocket();
    } catch (error) {
      if (error?.response?.status === 401) {
        set({ authUser: null });
        get().disconnectSocket();
      } else {
        console.error("Error in checkAuth:", error);
      }
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  signup: async (data) => {
    set({ isSigningUp: true });
    try {
      const res = await axiosInstance.post("/auth/signup", data);
      get().disconnectSocket();
      const remembered = rememberAccount(res.data);
      set({
        authUser: res.data,
        accounts: remembered.accounts,
        activeAccountId: remembered.activeAccountId,
      });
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
      get().disconnectSocket();
      const remembered = rememberAccount(res.data);
      set({
        authUser: res.data,
        accounts: remembered.accounts,
        activeAccountId: remembered.activeAccountId,
      });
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

  switchAccount: async (accountId) => {
    const account = get().accounts.find((item) => item._id === accountId);
    if (!account) return false;
    if (get().activeAccountId === accountId) return true;

    get().disconnectSocket();
    writeActiveAccountId(accountId);
    set({
      activeAccountId: accountId,
      authUser: account,
      isCheckingAuth: true,
    });

    try {
      const res = await axiosInstance.get("/auth/check");
      const remembered = rememberAccount(res.data);
      set({
        authUser: res.data,
        accounts: remembered.accounts,
        activeAccountId: remembered.activeAccountId,
      });
      get().connectSocket();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, "This account session has expired. Sign in again."));
      set({ authUser: null });
      return false;
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  logout: async () => {
    const activeAccountId = get().activeAccountId;
    try {
      await axiosInstance.post("/auth/logout");
      get().disconnectSocket();

      const accounts = get().accounts.filter((item) => item._id !== activeAccountId);
      writeAccounts(accounts);

      if (accounts.length) {
        const nextAccountId = accounts[0]._id;
        writeActiveAccountId(nextAccountId);
        set({
          accounts,
          activeAccountId: nextAccountId,
          authUser: accounts[0],
          isCheckingAuth: true,
        });
        await get().checkAuth();
      } else {
        writeActiveAccountId("");
        set({
          accounts: [],
          activeAccountId: "",
          authUser: null,
          onlineUsers: [],
        });
      }

      toast.success("Logged out of this account");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not log out"));
    }
  },

  updateProfile: async (data) => {
    set({ isUpdatingProfile: true });
    try {
      const res = await axiosInstance.put("/auth/update-profile", data);
      const remembered = rememberAccount(res.data);
      set({
        authUser: res.data,
        accounts: remembered.accounts,
        activeAccountId: remembered.activeAccountId,
      });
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
    const { authUser, socket, activeAccountId } = get();
    if (!authUser?._id || socket) return;

    const nextSocket = io(BASE_URL, {
      withCredentials: true,
      reconnection: true,
      auth: { accountId: activeAccountId || authUser._id },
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
