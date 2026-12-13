import { useState } from "react";
import { useAuthStore } from "../store/useAuthStore";
import { Eye, EyeOff, Loader2, Lock, MessageSquare, User, AtSign } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthImagePattern from "../components/AuthImagePattern";
import toast from "react-hot-toast";

const USERNAME_PATTERN = /^@?[a-zA-Z0-9_]{3,24}$/;
const MAX_PASSWORD_BYTES = 1024 * 1024;

const SignUpPage = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ fullName: "", username: "", password: "" });
  const { signup, isSigningUp } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const addingAccount = new URLSearchParams(location.search).get("add") === "1";

  const handleSubmit = async (e) => {
    e.preventDefault();

    const fullName = formData.fullName.trim();
    const username = formData.username.trim().replace(/^@/, "").toLowerCase();
    const passwordBytes = new TextEncoder().encode(formData.password).length;

    if (fullName.length < 2 || fullName.length > 60) {
      toast.error("Full name must contain 2–60 characters");
      return;
    }
    if (!USERNAME_PATTERN.test(formData.username.trim())) {
      toast.error("Username must be 3–24 letters, numbers, or underscores");
      return;
    }
    if (formData.password.length === 0) {
      toast.error("Enter a password");
      return;
    }
    if (passwordBytes > MAX_PASSWORD_BYTES) {
      toast.error("Password is too large");
      return;
    }

    const success = await signup({ fullName, username, password: formData.password });
    if (success) navigate("/", { replace: true });
  };

  return (
    <div className="min-h-[calc(100dvh-4rem)] grid lg:grid-cols-2">
      <div className="flex flex-col justify-center items-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center mb-8">
            <div className="flex flex-col items-center gap-2 group">
              <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <MessageSquare className="size-6 text-primary" />
              </div>
              <h1 className="text-2xl font-bold mt-2">{addingAccount ? "Create another account" : "Create Account"}</h1>
              <p className="text-base-content/60">Get started with your free account</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="form-control">
              <label className="label" htmlFor="signup-fullname">
                <span className="label-text font-medium">Full Name</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="size-5 text-base-content/40" />
                </div>
                <input
                  id="signup-fullname"
                  type="text"
                  name="fullName"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={60}
                  className="input input-bordered w-full pl-10"
                  placeholder="John Doe"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                />
              </div>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="signup-username">
                <span className="label-text font-medium">Username</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <AtSign className="size-5 text-base-content/40" />
                </div>
                <input
                  id="signup-username"
                  type="text"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck="false"
                  required
                  minLength={3}
                  maxLength={25}
                  pattern="@?[A-Za-z0-9_]{3,24}"
                  title="Use 3–24 letters, numbers, or underscores. The @ prefix is optional."
                  className="input input-bordered w-full pl-10"
                  placeholder="your_username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                />
              </div>
            </div>

            <div className="form-control">
              <label className="label" htmlFor="signup-password">
                <span className="label-text font-medium">Password</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="size-5 text-base-content/40" />
                </div>
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  name="new-password"
                  autoComplete="new-password"
                  required
                  className="input input-bordered w-full pl-10 pr-12"
                  placeholder="Choose any password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? (
                    <EyeOff className="size-5 text-base-content/40" />
                  ) : (
                    <Eye className="size-5 text-base-content/40" />
                  )}
                </button>
              </div>
              <label className="label">
                <span className="label-text-alt text-base-content/50">No minimum length. Use a password you can remember and keep private.</span>
              </label>
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={isSigningUp}>
              {isSigningUp ? (
                <><Loader2 className="size-5 animate-spin" /> Loading...</>
              ) : "Create Account"}
            </button>
          </form>

          <div className="text-center">
            <p className="text-base-content/60">
              Already have an account?{" "}
              <Link to={addingAccount ? "/login?add=1" : "/login"} className="link link-primary">Sign in</Link>
            </p>
          </div>
        </div>
      </div>

      <AuthImagePattern
        title="Join our community"
        subtitle="Connect with friends, share moments, and stay in touch with your loved ones."
      />
    </div>
  );
};

export default SignUpPage;
