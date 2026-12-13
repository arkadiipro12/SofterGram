import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Loader } from "lucide-react";
import { Toaster } from "react-hot-toast";

import Navbar from "./components/Navbar";
import HomePage from "./pages/HomePage";
import SignUpPage from "./pages/SignUpPage";
import LoginPage from "./pages/LoginPage";
import SettingsPage from "./pages/SettingsPage";
import ProfilePage from "./pages/ProfilePage";
import MarketplacePage from "./pages/MarketplacePage";
import AdminPage from "./pages/AdminPage";
import { useAuthStore } from "./store/useAuthStore";
import { useChatStore } from "./store/useChatStore";
import { useThemeStore } from "./store/useThemeStore";

const App = () => {
  const { authUser, checkAuth, isCheckingAuth } = useAuthStore();
  const { setSelectedUser } = useChatStore();
  const { theme } = useThemeStore();
  const authUserId = authUser?._id || null;
  const location = useLocation();
  const addingAccount = new URLSearchParams(location.search).get("add") === "1";

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    // Do not carry a selected conversation from one signed-in account to another.
    setSelectedUser(null);
  }, [authUserId, setSelectedUser]);

  if (isCheckingAuth) {
    return (
      <div data-theme={theme} className="flex min-h-screen items-center justify-center">
        <Loader className="size-10 animate-spin" />
      </div>
    );
  }

  return (
    <div data-theme={theme} className="min-h-screen">
      <Navbar />
      <div className="pt-16">
        <Routes>
          <Route path="/" element={authUser ? <HomePage /> : <Navigate to="/login" replace />} />
          <Route path="/signup" element={!authUser || addingAccount ? <SignUpPage /> : <Navigate to="/" replace />} />
          <Route path="/login" element={!authUser || addingAccount ? <LoginPage /> : <Navigate to="/" replace />} />
          <Route path="/settings" element={authUser ? <SettingsPage /> : <Navigate to="/login" replace />} />
          <Route path="/profile" element={authUser ? <ProfilePage /> : <Navigate to="/login" replace />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/admin" element={authUser?.role === "admin" ? <AdminPage /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Toaster position="top-right" toastOptions={{ duration: 3200 }} />
    </div>
  );
};

export default App;
