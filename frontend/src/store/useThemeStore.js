import { create } from "zustand";

const VALID_THEMES = ["light", "dark"];

function getInitialTheme() {
  try {
    const savedTheme = window.localStorage.getItem("chat-theme");
    return VALID_THEMES.includes(savedTheme) ? savedTheme : "light";
  } catch {
    return "light";
  }
}

function persistTheme(theme) {
  try {
    window.localStorage.setItem("chat-theme", theme);
  } catch {
    // Theme remains active for this session if browser storage is unavailable.
  }
}

export const useThemeStore = create((set) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    if (!VALID_THEMES.includes(theme)) return;
    persistTheme(theme);
    set({ theme });
  },
  toggleTheme: () => set((state) => {
    const theme = state.theme === "dark" ? "light" : "dark";
    persistTheme(theme);
    return { theme };
  }),
}));
