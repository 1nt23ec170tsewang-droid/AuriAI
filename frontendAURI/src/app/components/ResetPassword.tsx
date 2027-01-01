import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Lock, Eye, EyeOff, Check, X, ArrowLeft } from "lucide-react";
import AuriLogo from "./AuriLogo";

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const token = searchParams.get("token") || searchParams.get("oobCode") || "";
  const email = searchParams.get("email") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error" | ""; message: string }>({
    type: "",
    message: "",
  });

  // Password criteria checks (minimum 8 characters + strong complexity)
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  const passwordsMatch = password === confirmPassword && password !== "";
  const isPasswordValid = hasMinLength && hasUppercase && hasNumber && hasSpecialChar;
  const isSubmitDisabled = !isPasswordValid || !passwordsMatch || loading || !token;

  useEffect(() => {
    if (!token) {
      setStatus({
        type: "error",
        message: "Invalid or missing password reset token. Please request a new reset link.",
      });
    }
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;

    setLoading(true);
    setStatus({ type: "", message: "" });

    try {
      const res = await resetPassword(password, token, email);
      if (res.success) {
        showToast("Password reset successful! Please sign in.", "success");
        setStatus({
          type: "success",
          message: "Password reset completed! Redirecting to Sign In…",
        });
        setTimeout(() => {
          navigate("/login", { replace: true });
        }, 1800);
      } else {
        setStatus({
          type: "error",
          message: res.error || "This reset link is invalid or has expired. Please request a new one.",
        });
      }
    } catch {
      setStatus({
        type: "error",
        message: "An unexpected error occurred. Please request a new reset link.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-[0_20px_60px_-15px_rgba(17,22,37,0.08)] border border-[#E7E2DA]/80 p-8">
        <div className="flex items-center gap-3 mb-6">
          <AuriLogo size={40} variant="light" />
          <div>
            <p className="text-base font-bold text-[#111625] leading-tight tracking-tight">Auri</p>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#D95D24]">AI Chief of Staff</p>
          </div>
        </div>

        <h1 className="text-2xl font-extrabold text-[#111625] mb-1 tracking-tight">Reset Password</h1>
        <p className="text-sm text-slate-500 mb-6">Choose a strong new password for your account.</p>

        {status.message && (
          <div
            className={`p-4 rounded-xl mb-5 text-sm border ${
              status.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-600"
            }`}
          >
            <p>{status.message}</p>
            {status.type === "error" && (
              <button
                type="button"
                onClick={() => navigate("/login?forgot=1")}
                className="mt-3 w-full py-2.5 bg-[#111625] hover:bg-[#1E263D] text-white rounded-full text-xs font-bold tracking-wide transition-all"
              >
                Request New Reset Link
              </button>
            )}
          </div>
        )}

        {token && status.type !== "success" && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* New Password */}
            <div>
              <label className="block text-xs font-semibold text-[#111625] uppercase tracking-wide mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label className="block text-xs font-semibold text-[#111625] uppercase tracking-wide mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl text-[#111625] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D95D24] focus:border-transparent text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Strength checklist */}
            <div className="bg-[#FAF8F5] border border-[#E7E2DA] rounded-xl p-3 space-y-1.5">
              {[
                { met: hasMinLength, label: "At least 8 characters" },
                { met: hasUppercase, label: "One uppercase letter" },
                { met: hasNumber, label: "One number" },
                { met: hasSpecialChar, label: "One special character" },
                { met: passwordsMatch, label: "Passwords match" },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  {item.met ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <X className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
                  )}
                  <span className={`text-xs ${item.met ? "text-emerald-700 font-medium" : "text-slate-500"}`}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={isSubmitDisabled}
              className="w-full py-3 bg-[#D95D24] hover:bg-[#C24E1B] text-white rounded-full font-bold tracking-wide text-sm transition-all shadow-lg shadow-[#D95D24]/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-t-transparent border-white rounded-full animate-spin" />
                  Resetting…
                </>
              ) : (
                "Reset Password"
              )}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#111625]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
