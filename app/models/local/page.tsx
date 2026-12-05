"use client";

import { useToast } from "@/components/ui/Toast";

import { useState, useEffect, useCallback } from "react";
import {
  HardDrive,
  Download,
  Trash2,
  Play,
  StopCircle,
  Search,
  Plus,
  X,
  CheckCircle,
  RefreshCw,
  Layers,
  Cpu,
  FlaskConical,
  AlertCircle,
} from "lucide-react";
import { LOCAL_MODELS } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { getToken } from "@/lib/api-client";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

async function apiFetch(path: string, init: RequestInit = {}) {
  const token = getToken();
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...((init.headers as Record<string, string>) ?? {}) },
  });
}

function PullModal({ onClose, onPulled }: { onClose: () => void; onPulled?: () => void }) {
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const [pulling, setPulling] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");

  const name = search.trim().replace(/^ollama\s+pull\s+/, "");
  const [library,setLibrary] = useState<string[]>([]);
  useEffect(()=>{apiFetch("/ollama/library").then(r=>r.ok?r.json():[]).then(setLibrary).catch(()=>{});},[]);
  const matches = library.filter(tag=>tag.includes(name.toLowerCase()));
  const filtered = [...new Set([...(name ? [name] : []),...matches])].slice(0,40).map(name=>({name,desc:"Ollama library",size:""}));

  const handlePull = async (name: string) => {
    setPulling(name);
    setProgress(0);
    setProgressLabel("Starting...");

    try {
      const res = await apiFetch("/ollama/pull", {
        method: "POST",
        body: JSON.stringify({ name }),
      });

      if (!res.ok || !res.body) {
        throw new Error("Pull request failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      let pending = "";
      let success = false;
      while (true) {
        const { done, value } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        const lines = pending.split("\n");
        pending = done ? "" : lines.pop()!;
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = JSON.parse(line.slice(6));
          if (data.error) throw new Error(data.error);
          setProgressLabel(data.status ?? "");
          if (data.total) setProgress(Math.round(100 * data.completed / data.total));
          if (data.status === "success") success = true;
        }
        if (done) break;
      }
      if (!success) throw new Error("Download ended before installation completed");
      setPulling(null);
      setDone(name);
      onPulled?.();
    } catch (error) {
      setPulling(null);
      toast(error instanceof Error ? error.message : "Download failed", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-[520px] glass-heavy rounded-3xl border border-[rgba(255,255,255,0.12)] overflow-hidden animate-slide-up shadow-glow">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[rgba(255,255,255,0.07)]">
          <div>
            <h3 className="text-[16px] font-bold text-white">Pull Model</h3>
            <p className="text-[11px] text-white/40 mt-0.5">
              <a href="https://ollama.com/library" target="_blank" rel="noreferrer" className="underline">Browse the live Ollama library</a>
            </p>
          </div>
          <button
            onClick={onClose}
            className="glass rounded-xl p-2 border border-[rgba(255,255,255,0.08)] hover:border-white/20 text-white/40 hover:text-white/70 transition-all"
          >
            <X size={14} />
          </button>
        </div>

        <div className="px-6 py-4">
          <div className="flex items-center gap-2 glass rounded-xl px-3.5 py-2.5 border border-[rgba(255,255,255,0.1)] focus-within:border-[rgba(255,255,255,0.22)] mb-4 transition-all duration-200">
            <Search size={13} className="text-white/30" />
            <input
              autoFocus
              className="flex-1 bg-transparent text-[12px] text-white/80 placeholder-white/25 outline-none"
              placeholder="Search models or paste ollama pull command..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {filtered.map((m) => (
              <div
                key={m.name}
                className="glass rounded-2xl p-4 border border-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.14)] hover:bg-[rgba(255,255,255,0.04)] transition-all duration-200 flex items-center gap-3"
              >
                <div className="flex-1">
                  <div className="text-[12px] font-bold text-white/85 font-mono mb-0.5">
                    {m.name}
                  </div>
                  <div className="text-[10px] text-white/40">{m.desc}</div>
                  <div className="text-[10px] text-white/30 mt-0.5 font-mono">
                    {m.size}
                  </div>
                </div>

                {done === m.name ? (
                  <div className="flex items-center gap-1.5 text-[11px] text-white/70">
                    <CheckCircle size={14} />
                    Done
                  </div>
                ) : pulling === m.name ? (
                  <div className="w-32">
                    <div className="flex items-center justify-between text-[10px] text-white/40 mb-1">
                      <span className="flex items-center gap-1 truncate max-w-[80px]">
                        <RefreshCw size={10} className="animate-spin shrink-0" />
                        <span className="truncate">{progressLabel || "Pulling..."}</span>
                      </span>
                      <span className="font-mono shrink-0">{Math.min(Math.round(progress), 100)}%</span>
                    </div>
                    <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-white/60 rounded-full shimmer transition-all duration-200"
                        style={{ width: `${Math.min(progress, 100)}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => handlePull(m.name)}
                    className="glass rounded-xl px-3.5 py-2 text-[11px] font-semibold text-white/60 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.25)] hover:text-white transition-all duration-200 flex items-center gap-1.5"
                  >
                    <Download size={12} />
                    Pull
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Normalise Ollama API model into LOCAL_MODELS shape
function ollamaToLocal(m: Record<string, unknown>, idx: number) {
  const name = String(m.name ?? "");
  const sizeBytes = Number(m.size ?? 0);
  const sizeGB = (sizeBytes / (1024 ** 3)).toFixed(1) + " GB";
  const details = (m.details as Record<string, unknown>) ?? {};
  return {
    id: String(idx),
    name,
    displayName: name,
    parameters: String(details.parameter_size ?? "?"),
    size: sizeGB,
    quantization: String(details.quantization_level ?? "—"),
    status: "loaded" as const,
    memoryUsage: "—",
    lastUsed: m.modified_at ? new Date(String(m.modified_at)).toLocaleDateString() : "—",
    isCustom: false,
  };
}

export default function LocalModelsPage() {
  const {toast} = useToast();
  const [showPull, setShowPull] = useState(false);
  const [models, setModels] = useState<Array<Omit<ReturnType<typeof ollamaToLocal>, "status"> & {status:"loaded"|"idle"}>>([]);
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);

  const [endpoint, setEndpoint] = useState("");
  const [reason, setReason] = useState("");
  const loadModels = useCallback(async () => {
    try {
      const res = await apiFetch("/ollama/models");
      if (res.ok) {
        const data = await res.json();
        const ollamaModels = (data.models ?? []) as Record<string, unknown>[];
        setEndpoint(data.endpoint);
        const running = new Map<string, number>((data.running ?? []).map((m: {name: string; size_vram: number}) => [m.name, m.size_vram]));
        setModels(ollamaModels.map((m, i) => {
          const row = ollamaToLocal(m, i);
          return { ...row, status: running.has(row.name) ? "loaded" : "idle",
            memoryUsage: running.has(row.name) ? ((running.get(row.name) ?? 0) / 2 ** 30).toFixed(2) + " GB VRAM" : "—" };
        }));
        setOllamaOnline(true);
      } else {
        setModels([]); setReason(res.status === 409 ? "Not configured" : res.status === 401 ? "Sign in required" : "Offline"); setOllamaOnline(false);
      }
    } catch {
      setModels([]); setReason("Offline"); setOllamaOnline(false);
    }
  }, []);

  useEffect(() => { loadModels(); const timer = setInterval(loadModels, 15000); return () => clearInterval(timer); }, [loadModels]);

  const totalSize = models.reduce((sum, m) => {
    const gb = parseFloat(m.size);
    return isNaN(gb) ? sum : sum + gb;
  }, 0).toFixed(1) + " GB";
  const loadedCount = models.filter((m) => m.status === "loaded").length;

  return (
    <div className="p-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-white mb-1">
            Local Models
          </h1>
          <p className="text-[13px] text-white/45 font-medium">
            Manage models running locally via Ollama
          </p>
        </div>
        <button
          disabled={!ollamaOnline} onClick={() => setShowPull(true)}
          className="glass-md rounded-xl px-5 py-2.5 text-[12px] font-bold text-white border border-[rgba(255,255,255,0.18)] hover:bg-white/10 hover:border-white/30 transition-all duration-200 flex items-center gap-2"
        >
          <Plus size={14} />
          Pull Model
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          {
            label: "Models downloaded",
            value: String(models.length),
            icon: HardDrive,
          },
          {
            label: "Currently loaded",
            value: String(loadedCount),
            icon: Cpu,
          },
          {
            label: "Disk used",
            value: totalSize,
            icon: Layers,
          },
          {
            label: "Ollama status",
            value: ollamaOnline === null ? "Checking…" : ollamaOnline ? "Running" : reason,
            icon: CheckCircle,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="glass rounded-2xl p-4 border border-[rgba(255,255,255,0.08)] flex items-center gap-3 animate-slide-up"
          >
            <div className="glass rounded-xl p-2.5 border border-[rgba(255,255,255,0.1)]">
              <s.icon size={16} className="text-white/60" />
            </div>
            <div>
              <div className="text-[18px] font-bold text-white tracking-tight">
                {s.value}
              </div>
              <div className="text-[10px] text-white/35 font-medium tracking-wide">
                {s.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Ollama status bar */}
      <div className="glass rounded-2xl px-5 py-3.5 border border-[rgba(255,255,255,0.1)] flex items-center gap-4 mb-6 animate-slide-up">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${ollamaOnline === true ? "status-connected" : "bg-white/25"}`} />
          <span className="text-[12px] font-semibold text-white/80">Ollama server</span>
          {ollamaOnline === false && (
            <span className="flex items-center gap-1 text-[10px] text-red-300/60">
              <AlertCircle size={10} /> {reason}
            </span>
          )}
        </div>
        <div className="text-[11px] text-white/40 font-mono">
          {ollamaOnline ? endpoint : <a className="underline" href="/providers">Configure local Ollama</a>}
        </div>
        <div className="ml-auto text-[11px] text-white/40">
          {loadedCount} model{loadedCount !== 1 ? "s" : ""} in memory ·{" "}
          {models
            .filter((m) => m.status === "loaded")
            .map((m) => m.memoryUsage)
            .join(", ")} used
        </div>
      </div>

      {/* Models table */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden animate-slide-up">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[rgba(255,255,255,0.06)]">
              {[
                "Model",
                "Parameters",
                "Size",
                "Quantization",
                "Status",
                "Memory",
                "Modified",
                "Actions",
              ].map((h) => (
                <th
                  key={h}
                  className="px-5 py-3.5 text-left text-[10px] font-semibold text-white/25 tracking-widest uppercase"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {models.map((m) => (
              <tr
                key={m.id}
                className="border-b border-[rgba(255,255,255,0.04)] last:border-0 hover:bg-[rgba(255,255,255,0.03)] transition-colors duration-150 group"
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 glass rounded-xl border border-[rgba(255,255,255,0.1)] flex items-center justify-center">
                      <HardDrive size={13} className="text-white/40" />
                    </div>
                    <div>
                      <div className="text-[12px] font-bold text-white/85 font-mono">
                        {m.name}
                      </div>
                      <div className="text-[10px] text-white/40">
                        {m.displayName}
                        {m.isCustom && (
                          <span className="ml-2 glass rounded px-1 py-0.5 text-[8px] border border-[rgba(255,255,255,0.15)] text-white/60 font-bold tracking-wide">
                            CUSTOM
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 text-[12px] text-white/55 font-mono font-semibold">
                  {m.parameters}
                </td>
                <td className="px-5 py-4 text-[12px] text-white/55 font-mono">
                  {m.size}
                </td>
                <td className="px-5 py-4">
                  <span className="glass rounded-lg px-2 py-1 text-[9px] font-bold text-white/55 border border-[rgba(255,255,255,0.1)] font-mono">
                    {m.quantization}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "w-2 h-2 rounded-full",
                        m.status === "loaded"
                          ? "status-connected"
                          : "status-idle"
                      )}
                    />
                    <span
                      className={cn(
                        "text-[11px] font-semibold",
                        m.status === "loaded"
                          ? "text-white/80"
                          : "text-white/35"
                      )}
                    >
                      {m.status === "loaded" ? "In Memory" : "Idle"}
                    </span>
                  </div>
                </td>
                <td className="px-5 py-4 text-[11px] text-white/40 font-mono">
                  {m.memoryUsage}
                </td>
                <td className="px-5 py-4 text-[11px] text-white/35">
                  {m.lastUsed}
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <button
                      className="glass rounded-lg p-2 border border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/80 hover:border-[rgba(255,255,255,0.2)] transition-all duration-200"
                      onClick={() => location.assign(`/playground?provider=ollama&model=${encodeURIComponent(m.name)}`)} title="Open in Playground"
                    >
                      <FlaskConical size={13} />
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm(`Delete ${m.name}?`)) return;
                        try {
                          const result = await apiFetch(`/ollama/models/${encodeURIComponent(m.name)}`, { method: "DELETE" });
                          if (!result.ok) throw new Error("Ollama rejected the deletion");
                          await loadModels();
                        } catch {
                          toast("Could not delete the installed model", "error");
                        }
                      }}
                      className="glass rounded-lg p-2 border border-[rgba(255,255,255,0.08)] text-white/30 hover:text-red-300/70 hover:border-red-300/20 transition-all duration-200"
                      title="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPull && <PullModal onClose={() => setShowPull(false)} onPulled={() => { setShowPull(false); loadModels(); }} />}
    </div>
  );
}
