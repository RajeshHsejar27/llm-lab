"use client";

import { Info } from "lucide-react";

type Side = "top" | "bottom" | "left" | "right";

interface TooltipProps {
  tip: string;
  children?: React.ReactNode;
  side?: Side;
  width?: number;
}

function positionClasses(side: Side): string {
  switch (side) {
    case "top":
      return "bottom-full left-1/2 -translate-x-1/2 mb-2";
    case "bottom":
      return "top-full left-1/2 -translate-x-1/2 mt-2";
    case "left":
      return "right-full top-1/2 -translate-y-1/2 mr-2";
    case "right":
      return "left-full top-1/2 -translate-y-1/2 ml-2";
  }
}

export function Tooltip({
  tip,
  children,
  side = "top",
  width = 200,
}: TooltipProps) {
  return (
    <span tabIndex={0} className="relative inline-flex group/hint">
      {children ?? (
        <Info
          size={12}
          className="text-white/30 hover:text-white/60 transition-colors cursor-default"
        />
      )}
      <span
        role="tooltip"
        style={{ width: `${width}px` }}
        className={[
          "pointer-events-none absolute z-50 px-3 py-2 rounded-xl",
          "surface backdrop-blur-md border border-white/10",
          "text-[11px] text-white/90 leading-relaxed whitespace-normal",
          "invisible opacity-0 group-hover/hint:visible group-hover/hint:opacity-100 group-focus/hint:visible group-focus/hint:opacity-100",
          "transition-opacity duration-200",
          positionClasses(side),
        ].join(" ")}
      >
        {tip}
      </span>
    </span>
  );
}

export function InfoTip({ tip }: { tip: string }) {
  return (
    <Tooltip tip={tip} side="top">
      <Info
        size={12}
        className="text-white/30 hover:text-white/60 transition-colors cursor-default"
      />
    </Tooltip>
  );
}
