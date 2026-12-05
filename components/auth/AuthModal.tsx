"use client";

import { useState } from "react";
import { X, Eye, EyeOff, Loader2 } from "lucide-react";
import { login, register, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

interface AuthModalProps {
  requireAccount?: boolean;
  onClose: () => void;
}

export default function AuthModal({ onClose, requireAccount = false }: AuthModalProps) {
  const { refresh, loginMock } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function validate() {
    const errs: Record<string, string> = {};
    if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) errs.email = "Enter a valid email address";
    if (password.length < 8) errs.password = "Password must be at least 8 characters";
    if (mode === "register" && password !== confirmPassword) errs.confirmPassword = "Passwords do not match";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!validate()) return;
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password, displayName || undefined);
      }
      await refresh();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError(requireAccount ? "Could not reach the backend. Please retry." : "Backend offline — click \"Continue in mock mode\" to explore without a server.");
      }
    } finally {
      setLoading(false);
    }
  }

  function handleMockLogin() {
    loginMock();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative glass-heavy rounded-2xl p-8 w-full max-w-md border border-white/10 shadow-2xl">
        <button onClick={onClose} className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors">
          <X size={20} />
        </button>

        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl glass border border-white/10 mb-4">
            <span className="text-xl">⚗️</span>
          </div>
          <h2 className="text-xl font-semibold tracking-tight">LLM Lab</h2>
          <p className="text-sm text-white/40 mt-1">
            {mode === "login" ? "Sign in to your workspace" : "Create your workspace"}
          </p>
        </div>

        <div className="flex glass rounded-xl p-1 mb-6 text-sm">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(""); setFieldErrors({}); }}
              className={`flex-1 py-2 rounded-lg transition-all capitalize ${
                mode === m ? "bg-white text-black font-medium" : "text-white/50 hover:text-white"
              }`}
            >
              {m === "login" ? "Sign In" : "Register"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="block text-xs text-white/50 mb-1.5 uppercase tracking-wider">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full glass rounded-xl px-4 py-3 text-sm outline-none border border-white/5 focus:border-white/20 placeholder:text-white/20 transition-colors"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-white/50 mb-1.5 uppercase tracking-wider">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setFieldErrors((p) => ({ ...p, email: "" })); }}
              required
              placeholder="you@example.com"
              className={cn(
                "w-full glass rounded-xl px-4 py-3 text-sm outline-none border placeholder:text-white/20 transition-colors",
                fieldErrors.email ? "border-red-400/50" : "border-white/5 focus:border-white/20"
              )}
            />
            {fieldErrors.email && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.email}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs text-white/50 uppercase tracking-wider">Password</label>
              {mode === "login" && (
                <button type="button" className="text-[11px] text-white/30 hover:text-white/60 transition-colors">
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setFieldErrors((p) => ({ ...p, password: "" })); }}
                required
                minLength={8}
                placeholder="••••••••"
                className={cn(
                  "w-full glass rounded-xl px-4 py-3 pr-12 text-sm outline-none border placeholder:text-white/20 transition-colors",
                  fieldErrors.password ? "border-red-400/50" : "border-white/5 focus:border-white/20"
                )}
              />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70 transition-colors">
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {fieldErrors.password && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.password}</p>}
          </div>

          {mode === "register" && (
            <div>
              <label className="block text-xs text-white/50 mb-1.5 uppercase tracking-wider">Confirm Password</label>
              <div className="relative">
                <input
                  type={showConfirmPw ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setFieldErrors((p) => ({ ...p, confirmPassword: "" })); }}
                  required
                  placeholder="••••••••"
                  className={cn(
                    "w-full glass rounded-xl px-4 py-3 pr-12 text-sm outline-none border placeholder:text-white/20 transition-colors",
                    fieldErrors.confirmPassword ? "border-red-400/50" : "border-white/5 focus:border-white/20"
                  )}
                />
                <button type="button" onClick={() => setShowConfirmPw(!showConfirmPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70 transition-colors">
                  {showConfirmPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.confirmPassword && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.confirmPassword}</p>}
            </div>
          )}

          {error && (
            <div className="text-xs text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2 space-y-2">
              <p>{error}</p>
              {!requireAccount && <button type="button" onClick={handleMockLogin} className="text-white/60 underline underline-offset-2 hover:text-white transition-colors text-[11px]">
                Continue in mock mode →
              </button>}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-white text-black font-semibold py-3 rounded-xl hover:bg-white/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        {!requireAccount && <><div className="mt-5 flex items-center gap-3">
          <div className="flex-1 h-px bg-white/8" />
          <span className="text-[11px] text-white/25">or</span>
          <div className="flex-1 h-px bg-white/8" />
        </div>

        <button
          type="button"
          onClick={handleMockLogin}
          className="mt-4 w-full glass rounded-xl py-2.5 text-[12px] font-medium text-white/50 border border-white/8 hover:border-white/20 hover:text-white/80 transition-all"
        >
          Continue without account (mock mode)
        </button></>}
      </div>
    </div>
  );
}
