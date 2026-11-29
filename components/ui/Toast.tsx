"use client";

import { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastType = "success" | "error" | "info";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType, duration?: number) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

function ToastItem({ t, onRemove }: { t: Toast; onRemove: (id: string) => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const show = setTimeout(() => setVisible(true), 10);
    const hide = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onRemove(t.id), 300);
    }, t.duration ?? 3000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [t.id, t.duration, onRemove]);

  const dotColor =
    t.type === "success" ? "bg-green-400" :
    t.type === "error"   ? "bg-red-400" :
                           "bg-white/40";

  return (
    <div
      className={cn(
        "toast-item glass-heavy rounded-2xl px-4 py-3 border border-[rgba(255,255,255,0.12)] flex gap-3 items-start shadow-glass min-w-[280px] max-w-[360px] transition-all duration-300",
        visible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-8"
      )}
    >
      <div className={cn("w-2 h-2 rounded-full mt-1 shrink-0", dotColor)} />
      <p className="text-[12px] text-white/80 flex-1 leading-relaxed">{t.message}</p>
      <button
        onClick={() => { setVisible(false); setTimeout(() => onRemove(t.id), 300); }}
        className="text-white/30 hover:text-white/70 transition-colors shrink-0 mt-0.5"
      >
        <X size={13} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, type: ToastType = "info", duration?: number) => {
    const id = `t${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type, duration }]);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-6 right-6 z-[10000] flex flex-col gap-2 items-end pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto">
            <ToastItem t={t} onRemove={remove} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
