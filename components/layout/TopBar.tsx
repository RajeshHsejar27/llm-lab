"use client";

import { Search, Bell, ChevronRight, User, LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import AuthModal from "@/components/auth/AuthModal";

const BREADCRUMBS: Record<string, string[]> = {
  "/": ["Dashboard"],
  "/providers": ["Providers"],
  "/catalogue": ["Model Catalogue"],
  "/playground": ["Playground"],
  "/observability": ["Observability"],
  "/studio": ["Fine-Tune Studio"],
  "/models/local": ["Models", "Local"],
  "/settings": ["Settings"],
};

export function TopBar() {
  const pathname = usePathname();
  const crumbs = BREADCRUMBS[pathname] ?? ["LLM Lab"];
  const { user, isAuthenticated, logout } = useAuth();
  const [showAuth, setShowAuth] = useState(false);

  return (
    <header className="fixed top-0 left-60 right-0 h-14 z-40 flex items-center px-6 border-b border-[rgba(255,255,255,0.06)] glass-heavy">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 flex-1">
        {crumbs.map((c, i) => (
          <span key={c} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={12} className="text-white/20" />}
            <span
              className={
                i === crumbs.length - 1
                  ? "text-[13px] font-semibold text-white tracking-wide"
                  : "text-[13px] text-white/40"
              }
            >
              {c}
            </span>
          </span>
        ))}
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="flex items-center gap-2 glass rounded-xl px-3 py-2 w-52 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] transition-all duration-200">
          <Search size={12} className="text-white/30" />
          <input
            className="bg-transparent text-[11px] text-white/60 placeholder-white/25 outline-none flex-1 font-medium tracking-wide"
            placeholder="Search models, sessions..."
          />
          <kbd className="text-[9px] text-white/20 border border-[rgba(255,255,255,0.1)] rounded px-1 py-0.5 font-mono">
            ⌘K
          </kbd>
        </div>

        {/* Provider status pills */}
        <div className="flex items-center gap-1.5">
          {["AN", "OA", "OR", "GR", "OL"].map((p) => (
            <div
              key={p}
              className="glass rounded-lg px-2 py-1 text-[9px] font-bold tracking-widest text-white/50 border border-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.15)] hover:text-white/70 transition-all duration-200"
            >
              {p}
            </div>
          ))}
        </div>

        {/* Bell */}
        <button className="glass rounded-xl p-2 hover:glass-md border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] transition-all duration-200 relative">
          <Bell size={14} className="text-white/60" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white/80" />
        </button>

        {/* Auth */}
        {isAuthenticated ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 glass rounded-xl px-3 py-2 border border-[rgba(255,255,255,0.08)]">
              <User size={12} className="text-white/50" />
              <span className="text-[11px] text-white/60 max-w-[80px] truncate">
                {user?.display_name ?? user?.email?.split("@")[0]}
              </span>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="glass rounded-xl p-2 hover:glass-md border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] transition-all duration-200"
            >
              <LogOut size={14} className="text-white/50" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowAuth(true)}
            className="glass rounded-xl px-3 py-2 text-[11px] font-semibold text-white/70 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.25)] hover:text-white transition-all duration-200"
          >
            Sign In
          </button>
        )}
      </div>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
    </header>
  );
}
