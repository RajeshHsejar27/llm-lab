"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { createPortal } from "react-dom";

const SECTIONS = [
  {
    title: "Navigation",
    rows: [
      { keys: ["Ctrl+K"], label: "Open command palette" },
      { keys: ["?"], label: "Show this help" },
      { keys: ["G", "D"], label: "Go to Dashboard" },
      { keys: ["G", "P"], label: "Go to Playground" },
      { keys: ["G", "C"], label: "Go to Catalogue" },
      { keys: ["G", "O"], label: "Go to Observability" },
    ],
  },
  {
    title: "Playground",
    rows: [
      { keys: ["Enter"], label: "Send message" },
      { keys: ["Shift+Enter"], label: "New line" },
      { keys: ["Escape"], label: "Stop generation" },
    ],
  },
  {
    title: "General",
    rows: [
      { keys: ["Escape"], label: "Close modal / palette" },
      { keys: ["↑", "↓"], label: "Navigate list" },
      { keys: ["Enter"], label: "Select item" },
    ],
  },
];

function KeyChip({ k }: { k: string }) {
  return (
    <kbd className="glass rounded-md px-2 py-1 text-[10px] font-mono border border-[rgba(255,255,255,0.15)] text-white/70">
      {k}
    </kbd>
  );
}

function Modal({ onClose }: { onClose: () => void }) {
  return createPortal(
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9997] flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="glass-heavy rounded-3xl border border-[rgba(255,255,255,0.12)] w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col animate-slide-up shadow-glass">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-[rgba(255,255,255,0.07)] shrink-0">
          <span className="text-[16px] font-bold text-white flex-1">Keyboard Shortcuts</span>
          <kbd className="glass rounded-lg px-2.5 py-1 text-[11px] font-mono border border-[rgba(255,255,255,0.15)] text-white/50">?</kbd>
          <button
            onClick={onClose}
            className="glass rounded-xl p-2 border border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/80 transition-colors ml-1"
          >
            <X size={14} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-4 grid grid-cols-1 md:grid-cols-2 gap-x-10">
          {SECTIONS.map((section) => (
            <div key={section.title} className="mb-2">
              <p className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-2 mt-4">
                {section.title}
              </p>
              {section.rows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between py-2 border-b border-[rgba(255,255,255,0.04)] last:border-0"
                >
                  <span className="text-[12px] text-white/60">{row.label}</span>
                  <div className="flex items-center gap-1">
                    {row.keys.map((k, i) => (
                      <span key={i} className="flex items-center gap-1">
                        {i > 0 && <span className="text-[10px] text-white/25">+</span>}
                        <KeyChip k={k} />
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="px-6 py-3 border-t border-[rgba(255,255,255,0.05)] shrink-0">
          <p className="text-[11px] text-white/25 text-center">
            Press <kbd className="font-mono text-white/35">?</kbd> again or <kbd className="font-mono text-white/35">Esc</kbd> to close
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function ShortcutsModal() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); return; }
      const tag = (document.activeElement as HTMLElement)?.tagName?.toLowerCase();
      const editable = (document.activeElement as HTMLElement)?.isContentEditable;
      if (tag === "input" || tag === "textarea" || editable) return;
      if (e.key === "?") { e.preventDefault(); setOpen((o) => !o); }
    };
    const onEvent = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("llmlab:open-shortcuts", onEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("llmlab:open-shortcuts", onEvent);
    };
  }, []);

  if (!mounted || !open) return null;
  return <Modal onClose={() => setOpen(false)} />;
}
