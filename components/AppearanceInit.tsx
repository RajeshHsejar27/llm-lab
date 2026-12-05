"use client";
import {lightAccents} from "@/lib/light-accents";
import { useEffect } from "react";

const ACCENTS: Record<string, string> = { none: "#ffffff", blue: "#60a5fa", violet: "#a78bfa", rose: "#fb7185", amber: "#fbbf24", emerald: "#34d399", cyan: "#22d3ee" };
const FONTS: Record<string, string>   = { sm: "13px", md: "14px", lg: "15px" };
const BG: Record<string, { blur: string; bg: string }> = {
  subtle:  { blur: "8px",  bg: "rgba(255,255,255,0.03)" },
  default: { blur: "16px", bg: "rgba(255,255,255,0.06)" },
  heavy:   { blur: "28px", bg: "rgba(255,255,255,0.10)" },
};

export function AppearanceInit() {
  useEffect(() => {
    try {
      const theme = localStorage.getItem("llmlab_theme") ?? "dark";
      document.documentElement.setAttribute("data-theme", theme);

      const palette = theme === "light" ? lightAccents : ACCENTS; // light theme uses CSS vars, no JS overrides needed

      const a = localStorage.getItem("llmlab_accent") ?? "none";
      const f = localStorage.getItem("llmlab_fontsize") ?? "md";
      const b = localStorage.getItem("llmlab_bg") ?? "default";
      const r = document.documentElement;
      r.style.setProperty("--accent", palette[a] ?? palette.none);
      r.style.setProperty("--accent-muted", (palette[a] ?? palette.none) + "33");
      r.style.setProperty("--base-font-size", FONTS[f] ?? "14px");
      r.style.setProperty("--glass-blur", BG[b]?.blur ?? "16px");
      r.style.setProperty("--glass-bg", BG[b]?.bg ?? "rgba(255,255,255,0.06)");
    } catch { /* no localStorage in SSR */ }
  }, []);
  return null;
}
