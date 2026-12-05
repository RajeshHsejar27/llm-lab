"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FlaskConical,
  Library,
  BarChart3,
  Brain,
  BookMarked,
  Cpu,
  HardDrive,
  HelpCircle,
  Settings,
  Plus,
  Activity,
  Search,
} from "lucide-react";
import { getCatalogueModels, getSessions } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface Command {
  id: string;
  label: string;
  hint?: string;
  icon: React.ElementType;
  href: string;
}

const COMMANDS: Command[] = [
  { id: "favourites", label: "Go to Favourite Models", icon: Library, href: "/favourites" },
  { id: "dashboard",    label: "Go to Dashboard",       hint: "G D", icon: LayoutDashboard, href: "/" },
  { id: "playground",   label: "Go to Playground",      hint: "G P", icon: FlaskConical,    href: "/playground" },
  { id: "catalogue",    label: "Go to Catalogue",       hint: "G C", icon: Library,         href: "/catalogue" },
  { id: "observability",label: "Go to Observability",   hint: "G O", icon: BarChart3,       href: "/observability" },
  { id: "rag",          label: "Go to RAG Knowledge",   hint: "G R", icon: Brain,           href: "/rag" },
  { id: "prompts",      label: "Go to Prompt Library",  hint: "G L", icon: BookMarked,      href: "/prompts" },
  { id: "studio",       label: "Go to Fine-Tune Studio",hint: "G S", icon: Cpu,             href: "/studio" },
  { id: "local",        label: "Go to Local Models",    hint: "G M", icon: HardDrive,       href: "/models/local" },
  { id: "help",         label: "Go to Help",            hint: "G H", icon: HelpCircle,      href: "/help" },
  { id: "settings",     label: "Go to Settings",        hint: "G ,", icon: Settings,        href: "/settings" },
  { id: "new-session",  label: "New Playground Session",             icon: Plus,            href: "/playground?new=1" },
  { id: "traces",       label: "View Traces",                        icon: Activity,        href: "/observability" },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const [entries, setEntries] = useState<Command[]>([]);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setEntries([]);
    Promise.all([getCatalogueModels().catch(() => []), getSessions().catch(() => [])]).then(([models,sessions]) => {
      if (active) setEntries([
        ...sessions.map(s => ({id: "session"+s.id, label: s.name, hint:"Session", icon: FlaskConical, href: "/playground?id="+s.id})),
        ...models.map(m => ({id:m.provider_slug+"::"+m.model_id,label:m.display_name+" · "+m.provider_slug,hint:m.model_id,icon:Library,href:"/catalogue?q="+encodeURIComponent(m.model_id)}))
      ]);
    });
    return () => { active = false; };
  }, [open]);
  const filtered = query.trim()
    ? [...COMMANDS,...entries].filter(c => (c.label+" "+(c.hint ?? "")).toLowerCase().includes(query.trim().toLowerCase())).slice(0,80)
    : COMMANDS;

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const navigate = useCallback((cmd: Command) => {
    if (location.pathname === "/playground" && cmd.href.startsWith("/playground?")) window.location.assign(cmd.href);
    else router.push(cmd.href);
    onClose();
  }, [router, onClose]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); setSelected((s) => Math.min(s + 1, filtered.length - 1)); }
      if (e.key === "ArrowUp")   { e.preventDefault(); setSelected((s) => Math.max(s - 1, 0)); }
      if (e.key === "Enter" && filtered[selected]) navigate(filtered[selected]);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, filtered, selected, navigate, onClose]);

  useEffect(() => { setSelected(0); }, [query]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-start justify-center pt-[15vh]"
      style={{ backdropFilter: "blur(8px)", background: "rgba(0,0,0,0.55)" }}
      onClick={onClose}
    >
      <div
        className="glass-heavy rounded-2xl w-[520px] max-h-[420px] border border-[rgba(255,255,255,0.12)] overflow-hidden flex flex-col shadow-glass animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 border-b border-[rgba(255,255,255,0.07)]">
          <Search size={15} className="text-white/30 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands..."
            className="flex-1 py-4 text-[14px] bg-transparent text-white placeholder-white/25 outline-none"
          />
          <kbd className="text-[10px] font-mono border border-white/15 rounded px-1.5 py-0.5 text-white/35 shrink-0">ESC</kbd>
        </div>

        <div className="overflow-y-auto flex-1 p-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-[12px] text-white/30">No commands found</div>
          ) : (
            filtered.map((cmd, i) => (
              <button
                key={cmd.id}
                onClick={() => navigate(cmd)}
                onMouseEnter={() => setSelected(i)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors duration-100",
                  i === selected ? "bg-white/8" : "hover:bg-white/4"
                )}
              >
                <div className="glass rounded-lg p-1.5 border border-[rgba(255,255,255,0.08)] shrink-0">
                  <cmd.icon size={13} className="text-white/60" />
                </div>
                <span className="text-[13px] text-white/80 flex-1">{cmd.label}</span>
                {cmd.hint && (
                  <span className="text-[10px] font-mono text-white/25 shrink-0">{cmd.hint}</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
