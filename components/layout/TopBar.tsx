"use client";

import { Search, Bell, ChevronRight, User, LogOut, Menu, X, HelpCircle, Settings, ChevronDown } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import AuthModal from "@/components/auth/AuthModal";
import { useLayout } from "@/lib/layout-context";

const BREADCRUMBS: Record<string, string[]> = {
  "/": ["Dashboard"],
  "/providers": ["Providers"],
  "/catalogue": ["Model Catalogue"],
  "/playground": ["Playground"],
  "/observability": ["Observability"],
  "/studio": ["Fine-Tune Studio"],
  "/models/local": ["Models", "Local"],
  "/settings": ["Settings"],
  "/prompts": ["Prompt Library"],
  "/rag": ["RAG Knowledge Base"],
  "/help": ["Help & Manual"],
};

export function TopBar() {
  const pathname = usePathname();
  const crumbs = BREADCRUMBS[pathname] ?? ["LLM Lab"];
  const { user, isAuthenticated, logout } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const { sidebarOpen, setSidebarOpen } = useLayout();
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowUserMenu(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <header className="fixed top-0 left-0 md:left-60 right-0 h-14 z-40 flex items-center px-4 md:px-6 border-b border-[rgba(255,255,255,0.06)] glass-heavy">
      {/* Hamburger — mobile only */}
      <button
        className="md:hidden mr-3 glass rounded-xl p-2 hover:glass-md border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] transition-all duration-200"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label="Toggle sidebar"
      >
        {sidebarOpen ? (
          <X size={16} className="text-white/70" />
        ) : (
          <Menu size={16} className="text-white/70" />
        )}
      </button>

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
        {/* Search — hidden on mobile */}
        <div className="hidden md:flex items-center gap-2 glass rounded-xl px-3 py-2 w-52 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] transition-all duration-200">
          <Search size={12} className="text-white/30" />
          <input
            className="bg-transparent text-[11px] text-white/60 placeholder-white/25 outline-none flex-1 font-medium tracking-wide"
            placeholder="Search models, sessions..."
          />
          <kbd className="text-[9px] text-white/20 border border-[rgba(255,255,255,0.1)] rounded px-1 py-0.5 font-mono">
            ⌘K
          </kbd>
        </div>

        {/* Provider status pills — hidden below lg */}
        <div className="hidden lg:flex items-center gap-1.5">
          {["AN", "OA", "OR", "GR", "OL"].map((p) => (
            <div
              key={p}
              className="glass rounded-lg px-2 py-1 text-[9px] font-bold tracking-widest text-white/50 border border-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.15)] hover:text-white/70 transition-all duration-200"
            >
              {p}
            </div>
          ))}
        </div>

        {/* Shortcuts help */}
        <button
          onClick={() => window.dispatchEvent(new Event("llmlab:open-shortcuts"))}
          className="glass rounded-xl p-2 hover:glass-md border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] transition-all duration-200"
          title="Keyboard shortcuts (?)"
        >
          <HelpCircle size={14} className="text-white/60" />
        </button>

        {/* Bell */}
        <button className="glass rounded-xl p-2 hover:glass-md border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] transition-all duration-200 relative">
          <Bell size={14} className="text-white/60" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-white/80" />
        </button>

        {/* Auth */}
        {isAuthenticated ? (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 glass rounded-xl px-3 py-2 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.22)] transition-all duration-200"
            >
              <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center text-[10px] font-bold text-white/80">
                {(user?.display_name ?? user?.email ?? "?").slice(0, 2).toUpperCase()}
              </div>
              <span className="text-[12px] font-medium text-white/70 hidden sm:block">
                {(user?.display_name ?? user?.email?.split("@")[0] ?? "User").split(" ")[0]}
              </span>
              <ChevronDown size={11} className="text-white/40" />
            </button>
            {showUserMenu && (
              <div className="absolute right-0 top-full mt-2 w-44 glass-heavy rounded-2xl border border-[rgba(255,255,255,0.12)] overflow-hidden z-50 animate-slide-up shadow-glass">
                <div className="px-4 py-3 border-b border-[rgba(255,255,255,0.07)]">
                  <p className="text-[12px] font-semibold text-white/80 truncate">{user?.display_name ?? "User"}</p>
                  <p className="text-[10px] text-white/35 truncate mt-0.5">{user?.email}</p>
                </div>
                <button
                  onClick={() => { setShowUserMenu(false); router.push("/settings"); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[12px] text-white/60 hover:text-white/90 hover:bg-white/5 transition-colors"
                >
                  <Settings size={13} />
                  Settings
                </button>
                <button
                  onClick={() => { setShowUserMenu(false); logout(); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[12px] text-white/60 hover:text-red-300/80 hover:bg-red-400/5 transition-colors border-t border-[rgba(255,255,255,0.06)]"
                >
                  <LogOut size={13} />
                  Sign Out
                </button>
              </div>
            )}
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
