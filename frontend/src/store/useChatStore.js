import { create } from "zustand";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "./useAuthStore";

const getErrorMessage = (error) => error?.response?.data?.message || "Something went wrong";

export const useChatStore = create((set, get) => ({
  messages: [],
  users: [],
  selectedUser: null,
  isUsersLoading: false,
  isMessagesLoading: false,

  getUsers: async () => {
    set({ isUsersLoading: true });
    try {
      const res = await axiosInstance.get("/messages/users");
      set({ users: Array.isArray(res.data) ? res.data : [] });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMessages: async (userId) => {
    set({ isMessagesLoading: true, messages: [] });
    try {
      const res = await axiosInstance.get("/messages/" + userId);
      if (String(get().selectedUser?._id) === String(userId)) {
        set({ messages: Array.isArray(res.data) ? res.data : [] });
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      if (String(get().selectedUser?._id) === String(userId)) {
        set({ isMessagesLoading: false });
      }
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser } = get();
    if (!selectedUser?._id) return false;

    try {
      const res = await axiosInstance.post("/messages/send/" + selectedUser._id, messageData);
      if (String(get().selectedUser?._id) === String(selectedUser._id)) {
        set((state) => ({ messages: [...state.messages, res.data] }));
      }
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    }
  },

  subscribeToMessages: () => {
    const selectedUserId = get().selectedUser?._id;
    const socket = useAuthStore.getState().socket;
    if (!selectedUserId || !socket) return;

    socket.off("newMessage");
    socket.on("newMessage", (newMessage) => {
      if (String(newMessage.senderId) !== String(selectedUserId)) return;
      set((state) => ({ messages: [...state.messages, newMessage] }));
    });
  },

  unsubscribeFromMessages: () => {
    const socket = useAuthStore.getState().socket;
    socket?.off("newMessage");
  },

  setSelectedUser: (selectedUser) => set({
    selectedUser,
    messages: [],
    isMessagesLoading: false,
  }),
}));
