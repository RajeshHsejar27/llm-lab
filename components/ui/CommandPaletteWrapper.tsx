"use client";

import { useState, useEffect } from "react";
import { CommandPalette } from "./CommandPalette";

export function CommandPaletteWrapper() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onCustom = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("llmlab:open-command-palette", onCustom);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("llmlab:open-command-palette", onCustom);
    };
  }, []);

  return <CommandPalette open={open} onClose={() => setOpen(false)} />;
}
