"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Plug,
  Library,
  FlaskConical,
  BarChart3,
  Cpu,
  HardDrive,
  Settings,
  Zap,
  BookMarked,
  Brain,
  HelpCircle,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLayout } from "@/lib/layout-context";

const NAV = [
  {
    group: "Overview",
    items: [{ label: "Dashboard", icon: LayoutDashboard, href: "/" }],
  },
  {
    group: "Configuration",
    items: [
      { label: "Providers", icon: Plug, href: "/providers" },
      { label: "Model Catalogue", icon: Library, href: "/catalogue" },
    ],
  },
  {
    group: "Experiment",
    items: [
      { label: "Playground", icon: FlaskConical, href: "/playground" },
      { label: "Observability", icon: BarChart3, href: "/observability" },
      { label: "Prompt Library", icon: BookMarked, href: "/prompts" },
      { label: "RAG Knowledge Base", icon: Brain, href: "/rag" },
    ],
  },
  {
    group: "Customization",
    items: [
      { label: "Fine-Tune Studio", icon: Cpu, href: "/studio" },
      { label: "Local Models", icon: HardDrive, href: "/models/local" },
    ],
  },
  {
    group: "System",
    items: [
      { label: "Settings", icon: Settings, href: "/settings" },
      { label: "Help & Manual", icon: HelpCircle, href: "/help" },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen } = useLayout();

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col glass-heavy border-r border-[rgba(255,255,255,0.07)]",
          "w-64 md:w-60",
          // Mobile: slide in/out; Desktop: always visible
          "transition-transform duration-300",
          "md:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        {/* Logo */}
        <div className="px-5 py-6 flex items-center gap-3 border-b border-[rgba(255,255,255,0.06)]">
          <div className="w-8 h-8 rounded-xl glass-md flex items-center justify-center border border-[rgba(255,255,255,0.15)]">
            <Zap size={15} className="text-white" />
          </div>
          <div>
            <span className="text-[13px] font-bold tracking-widest text-white uppercase">
              LLM Lab
            </span>
            <div className="text-[9px] text-white/30 tracking-widest uppercase mt-0.5">
              v2.0 · Phase 6
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV.map((group) => (
            <div key={group.group}>
              <div className="px-2 mb-1.5 text-[9px] font-semibold tracking-[0.2em] uppercase text-white/25">
                {group.group}
              </div>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={cn(
                          "nav-item flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12px] font-medium tracking-wide transition-all duration-200 group",
                          active
                            ? "active glass-md text-white border border-[rgba(255,255,255,0.12)]"
                            : "text-white/45 hover:text-white/80 hover:bg-[rgba(255,255,255,0.04)]"
                        )}
                      >
                        <item.icon
                          size={14}
                          className={cn(
                            "transition-all duration-200",
                            active
                              ? "text-white"
                              : "text-white/40 group-hover:text-white/70"
                          )}
                        />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Ctrl+K hint */}
        <div className="px-3 pb-3">
          <button
            onClick={() => window.dispatchEvent(new Event("llmlab:open-command-palette"))}
            className="w-full glass rounded-xl px-3 py-2.5 border border-[rgba(255,255,255,0.06)] flex items-center gap-2 text-white/25 hover:text-white/50 hover:border-[rgba(255,255,255,0.12)] transition-all duration-200"
          >
            <Search size={11} />
            <span className="text-[11px] flex-1 text-left">Quick search</span>
            <kbd className="text-[9px] font-mono border border-white/15 rounded px-1.5 py-0.5 text-white/35">⌘K</kbd>
          </button>
        </div>

        {/* Bottom status bar */}
        <div className="px-4 py-4 border-t border-[rgba(255,255,255,0.06)]">
          <div className="glass rounded-xl px-3 py-2.5 flex items-center gap-2.5">
            <div className="w-1.5 h-1.5 rounded-full status-connected" />
            <div>
              <div className="text-[11px] font-medium text-white/80">
                5 Providers Active
              </div>
              <div className="text-[10px] text-white/35 mt-0.5">247 models available</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
