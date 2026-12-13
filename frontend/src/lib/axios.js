import axios from "axios";

const ACTIVE_ACCOUNT_STORAGE_KEY = "softergram_active_account_v1";

export const axiosInstance = axios.create({
  baseURL: import.meta.env.MODE === "development" ? "http://localhost:5001/api" : "/api",
  withCredentials: true,
});

// Account sessions stay in separate HttpOnly cookies. The browser only stores
// the selected account ID and sends it as a selector; it never stores a JWT.
axiosInstance.interceptors.request.use((config) => {
  try {
    const activeAccountId = window.localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY);
    if (activeAccountId && /^[a-f\d]{24}$/i.test(activeAccountId)) {
      config.headers = config.headers || {};
      config.headers["X-SofterGram-Account"] = activeAccountId;
    }
  } catch {
    // Requests can still be made using the legacy single-session cookie.
  }

  return config;
});
