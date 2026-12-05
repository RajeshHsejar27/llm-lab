"use client";
import {promptTransferKey} from "@/lib/api-client";
import {readDraft,writeDraft,listDrafts} from "@/lib/playground-drafts";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Plus,
  Send,
  X,
  Settings2,
  RefreshCw,
  Copy,
  ThumbsUp,
  ThumbsDown,
  ChevronDown,
  Maximize2,
  MoreHorizontal,
  StickyNote,
  BookmarkPlus,
  Share2,
  Download,
  Sliders,
  Square,
  History,
  Clock,
  Terminal,
  BarChart2,
  BookOpen,
  Search,
  Paperclip,
  GitBranch,
} from "lucide-react";
import { InfoTip } from "@/components/ui/Tooltip";
import { useToast } from "@/components/ui/Toast";
import { defaults, readPreferences } from "@/lib/playground-preferences";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import {
  streamChat,
  createSession, updateSession,
  getSessions,
  getSession,
  modelKey, getFavourites, getCatalogueModels, getPrompts, type PromptOut,
  createRating,
  type CatalogueModel,
  type SessionOut,
  checkHealth,
} from "@/lib/api-client";

interface Message {
  id: string;
  backendId?: number;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  isStreaming?: boolean;
  latency?: number;
  tokens?: number;
  cost?: number;
  rating?: 1 | -1;
}

interface Panel {
  id: string;
  modelId: string;
  messages: Message[];
  showSettings: boolean;
  showSystem: boolean;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  topP: number;
}

// ─── Variable Fill Modal (Enhancement I) ──────────────────────────────────────

function VariableFillModal({
  vars,
  values,
  onChange,
  onInsert,
  onClose,
}: {
  vars: string[];
  values: Record<string, string>;
  onChange: (key: string, val: string) => void;
  onInsert: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-heavy rounded-2xl w-full max-w-md border border-[rgba(255,255,255,0.12)] p-6 animate-slide-up shadow-glass"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-[15px] font-bold text-white">Fill template variables</h3>
            <p className="text-[11px] text-white/35 mt-0.5">{vars.length} variable{vars.length !== 1 ? "s" : ""} detected</p>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white/70 transition-colors">
            <X size={14} />
          </button>
        </div>
        <div className="space-y-4">
          {vars.map((v) => (
            <div key={v}>
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-1.5 block font-mono">
                {"{"}
                {v}
                {"}"}
              </label>
              <input
                autoFocus={v === vars[0]}
                value={values[v] ?? ""}
                onChange={(e) => onChange(v, e.target.value)}
                className="w-full glass rounded-xl px-3.5 py-2.5 text-[13px] text-white/80 border border-[rgba(255,255,255,0.1)] outline-none bg-transparent focus:border-[rgba(255,255,255,0.25)] transition-colors placeholder-white/20"
                placeholder={`Enter ${v}…`}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-5">
          <button
            onClick={onClose}
            className="flex-1 glass rounded-xl px-4 py-2.5 text-[12px] font-semibold border border-[rgba(255,255,255,0.08)] text-white/50 hover:text-white/70 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onInsert}
            className="flex-1 glass-md rounded-xl px-4 py-2.5 text-[12px] font-bold border border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10 transition-colors"
          >
            Insert Prompt
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Model Selector ────────────────────────────────────────────────────────────

function ModelSelector({
  value,
  onChange,
  liveModels,
}: {
  value: string;
  onChange: (id: string) => void;
  liveModels: CatalogueModel[];
}) {
  const [open, setOpen] = useState(false);

  const { user } = useAuth();
  const favourites = getFavourites(user?.id);
  const keys = new Set(favourites.map(modelKey));
  const options = [...liveModels, ...favourites.filter(f => !liveModels.some(m => modelKey(m) === modelKey(f))).map(f => ({...f, available: false}))];
  const displayModels = options.filter(m => m.available || keys.has(modelKey(m))).sort((a,b) => Number(keys.has(modelKey(b))) - Number(keys.has(modelKey(a)))).map((m) => ({
        id: modelKey(m),
        rawId: m.model_id, available: m.available, favourite: keys.has(modelKey(m)),
        name: m.display_name,
        provider: m.provider_slug,
        icon: m.provider_slug.slice(0, 2).toUpperCase(),
        contextLength: m.context_length ?? 0,
        costIn: m.cost_input_per_1k,
      }));

  const [query, setQuery] = useState("");
  const matches = displayModels.filter(m=>m.id===value || m.rawId===value);
  const model = matches.length===1 ? matches[0] : undefined;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 glass rounded-xl px-3 py-2 text-[11px] font-semibold text-white/80 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.22)] transition-all duration-200"
      >
        <span className="glass rounded-md px-1.5 py-0.5 text-[9px] font-bold text-white/40 border border-[rgba(255,255,255,0.08)] tracking-widest">
          {model?.icon ?? "??"}
        </span>
        {model?.name ?? (value ? value + (matches.length>1 ? " · Choose provider" : " · Unavailable") : "Select model")}
        <ChevronDown size={11} className="text-white/40" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-72 glass-heavy rounded-2xl border border-[rgba(255,255,255,0.12)] z-50 overflow-hidden animate-slide-up shadow-glass">
          <div className="px-3 py-2 border-b border-[rgba(255,255,255,0.07)]">
            <p className="text-[10px] text-white/30 font-semibold uppercase tracking-widest">
              Select Model
            </p>
          </div>
          <input aria-label="Search models" placeholder="Search model or provider" value={query} onChange={e => setQuery(e.target.value)} className="w-full px-3 py-2 text-xs" />
          <div className="overflow-y-auto max-h-72">
            {displayModels.filter(m => [m.provider, m.name, m.id].join(" ").toLowerCase().includes(query.toLowerCase())).map((m) => (
              <button
                key={m.id} disabled={!m.available}
                onClick={() => { onChange(m.id); setOpen(false); }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[rgba(255,255,255,0.05)] transition-colors duration-150 border-b border-[rgba(255,255,255,0.04)] last:border-0",
                  m.id === value && "bg-[rgba(255,255,255,0.06)]"
                )}
              >
                <span className="glass rounded-md px-1.5 py-0.5 text-[9px] font-bold text-white/40 border border-[rgba(255,255,255,0.08)] tracking-widest">
                  {m.icon}
                </span>
                <div>
                  <div className="text-[11px] font-semibold text-white/80">{m.name}</div>
                  <div className="text-[9px] text-white/30 mt-0.5">
                    {m.favourite ? "★ " : ""}{m.available ? "Available" : "Unavailable"} · {m.provider} · {m.contextLength ? (m.contextLength / 1000).toFixed(0) + "K ctx" : "Context unknown"} ·{" "}
                    {m.provider === "ollama-cloud" ? "Cloud plan" : m.costIn === 0 ? "Free" : `$${m.costIn}/1K`}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1 glass rounded-lg px-2 py-1 border border-[rgba(255,255,255,0.07)]">
      <span className="text-[9px] text-white/30 font-medium">{label}</span>
      <span className="text-[9px] text-white/60 font-bold font-mono">{value}</span>
    </div>
  );
}

// ─── Playground Panel (with Enhancement D – branching) ────────────────────────

function PlaygroundPanel({
  panel,
  onUpdate,
  onRemove,
  canRemove,
  liveModels,
  onBranch,
  onRated,
  className,
}: {
  panel: Panel;
  onUpdate: (p: Partial<Panel>) => void;
  onRemove: () => void;
  canRemove: boolean;
  liveModels: CatalogueModel[];
  onRated: (id: string, score: 1 | -1) => void;
  onBranch: (msgId: string, newContent: string) => void;
  className?: string;
}) {
  const chatRef = useRef<HTMLDivElement>(null);
  // Enhancement D local state
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [panel.messages]);

  const lastAssistant = panel.messages.filter((m) => m.role === "assistant").at(-1);

  const feedback = useToast();
  const [ratingPending, setRatingPending] = useState(false);
  const handleRate = async (msg: Message, score: 1 | -1) => {
    if (!msg.backendId || ratingPending || msg.rating === score) return;
    setRatingPending(true);
    try {
      await createRating(msg.backendId, score);
      onRated(msg.id, score);
    } catch {
      feedback.toast("Could not save rating. Please retry.", "error");
    } finally {
      setRatingPending(false);
    }
  };

  return (
    <div className={cn("flex-1 flex flex-col glass rounded-2xl border border-[rgba(255,255,255,0.09)] overflow-hidden min-w-0", className)}>
      {/* Panel header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-[rgba(255,255,255,0.07)] shrink-0">
        <ModelSelector
          value={panel.modelId}
          onChange={(id) => onUpdate({ modelId: id })}
          liveModels={liveModels}
        />
        <div className="flex items-center gap-1 ml-auto">
          <button
            onClick={() => onUpdate({ showSettings: !panel.showSettings })}
            className={cn(
              "glass rounded-lg p-2 border transition-all duration-200",
              panel.showSettings
                ? "border-[rgba(255,255,255,0.2)] text-white/80 bg-[rgba(255,255,255,0.07)]"
                : "border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/70"
            )}
          >
            <Sliders size={12} />
          </button>
          <button
            onClick={() => onUpdate({ showSystem: !panel.showSystem })}
            className={cn(
              "glass rounded-lg p-2 border transition-all duration-200",
              panel.showSystem
                ? "border-[rgba(255,255,255,0.2)] text-white/80 bg-[rgba(255,255,255,0.07)]"
                : "border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/70"
            )}
            title="System Prompt"
          >
            <Terminal size={12} />
          </button>
          <button className="glass rounded-lg p-2 border border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/70 transition-all duration-200">
            <Maximize2 size={12} />
          </button>
          {canRemove && (
            <button
              onClick={onRemove}
              className="glass rounded-lg p-2 border border-[rgba(255,255,255,0.08)] text-white/30 hover:text-white/70 hover:border-[rgba(255,255,255,0.18)] transition-all duration-200"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Settings dropdown */}
      {panel.showSettings && (
        <div className="px-4 py-3 border-b border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] space-y-3 shrink-0">
          {[
            { label: "Temperature", key: "temperature" as const, min: 0, max: 2, step: 0.05, tip: "Controls randomness. Higher values (e.g. 1.5) make output more creative and varied; lower values (e.g. 0.2) make it more focused and deterministic." },
            { label: "Top-P", key: "topP" as const, min: 0, max: 1, step: 0.05, tip: "Nucleus sampling: only tokens whose cumulative probability reaches Top-P are considered. Lower values narrow the vocabulary; 1.0 includes all tokens." },
            { label: "Max Tokens", key: "maxTokens" as const, min: 256, max: 8192, step: 256, tip: "" },
          ].map((s) => (
            <div key={s.key} className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-[10px] text-white/40 w-28 font-medium">
                {s.label}
                {s.tip && <InfoTip tip={s.tip} />}
              </span>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={panel[s.key]}
                onChange={(e) => onUpdate({ [s.key]: parseFloat(e.target.value) })}
                className="flex-1 h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80"
              />
              <span className="text-[10px] text-white/60 font-mono w-10 text-right">{panel[s.key]}</span>
            </div>
          ))}
        </div>
      )}

      {/* System prompt */}
      {panel.showSystem && (
        <div className="px-4 py-3 border-b border-[rgba(255,255,255,0.06)] bg-[rgba(255,255,255,0.02)] shrink-0">
          <div className="text-[10px] text-white/30 font-semibold uppercase tracking-widest mb-2">System Prompt</div>
          <textarea
            rows={4}
            value={panel.systemPrompt}
            onChange={(e) => onUpdate({ systemPrompt: e.target.value })}
            placeholder="You are a helpful assistant..."
            className="w-full bg-transparent text-[12px] text-white/70 border border-[rgba(255,255,255,0.08)] rounded-xl p-3 outline-none resize-none placeholder-white/20 leading-relaxed focus:border-[rgba(255,255,255,0.18)] transition-all duration-200"
          />
        </div>
      )}

      {/* Chat area */}
      <div ref={chatRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0">
        {panel.messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-14 h-14 glass rounded-2xl border border-[rgba(255,255,255,0.1)] flex items-center justify-center mx-auto mb-4 text-white/20 text-2xl">⚗</div>
              <p className="text-[12px] text-white/30 font-medium">Send a prompt to begin</p>
              <p className="text-[10px] text-white/20 mt-1">Responses will stream here</p>
            </div>
          </div>
        )}
        {panel.messages.map((msg) => (
          <div key={msg.id} className={cn("flex gap-3 animate-slide-up group", msg.role === "user" && "flex-row-reverse")}>
            <div className={cn(
              "w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-bold shrink-0",
              msg.role === "user"
                ? "glass-md border border-[rgba(255,255,255,0.12)] text-white/60"
                : "bg-white/10 border border-[rgba(255,255,255,0.12)] text-white/40"
            )}>
              {msg.role === "user" ? "U" : "AI"}
            </div>
            <div className="max-w-[85%] flex flex-col items-end">
              <div className={cn(
                "rounded-2xl px-4 py-3 w-full",
                msg.role === "user"
                  ? "glass-md border border-[rgba(255,255,255,0.1)] text-white/90"
                  : "glass border border-[rgba(255,255,255,0.07)] text-white/80"
              )}>
                {/* Enhancement C: show attached image */}
                {msg.imageUrl && (
                  <img
                    src={msg.imageUrl}
                    alt="attachment"
                    className="w-24 h-24 rounded-xl object-cover mb-2 border border-white/15"
                  />
                )}
                {/* Enhancement D: edit mode */}
                {msg.role === "user" && editingMsgId === msg.id ? (
                  <textarea
                    value={editingContent}
                    onChange={(e) => setEditingContent(e.target.value)}
                    rows={3}
                    autoFocus
                    className="w-full bg-transparent text-[12px] text-white/80 border border-white/20 rounded-xl p-2 outline-none resize-none leading-relaxed"
                  />
                ) : (
                  <p className={cn("text-[12px] leading-relaxed whitespace-pre-wrap", msg.isStreaming && "streaming-cursor")}>
                    {msg.content}
                  </p>
                )}
                {msg.role === "assistant" && !msg.isStreaming && msg.content && (
                  <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-[rgba(255,255,255,0.06)]">
                    {msg.latency != null && <MetricPill label="⏱" value={`${msg.latency}ms`} />}
                    {msg.tokens != null && <MetricPill label="⬡" value={`${msg.tokens} tok`} />}
                    {msg.cost != null && <MetricPill label="$" value={msg.cost.toFixed(5)} />}
                    <div className="ml-auto flex items-center gap-1">
                      <button className="text-white/25 hover:text-white/60 transition-colors" aria-label="Copy response" onClick={async () => {try {await navigator.clipboard.writeText(msg.content);feedback.toast("Response copied", "success");} catch {feedback.toast("Could not copy response", "error");}}}>
                        <Copy size={11} />
                      </button>
                      <button
                        disabled={ratingPending || !msg.backendId}
                        onClick={() => handleRate(msg, 1)}
                        className={cn("transition-colors", msg.rating === 1 ? "text-white/80" : "text-white/25 hover:text-white/70")}
                      >
                        <ThumbsUp size={11} />
                      </button>
                      <button
                        disabled={ratingPending || !msg.backendId}
                        onClick={() => handleRate(msg, -1)}
                        className={cn("transition-colors", msg.rating === -1 ? "text-white/80" : "text-white/25 hover:text-white/70")}
                      >
                        <ThumbsDown size={11} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              {/* Enhancement D: branch controls */}
              {msg.role === "user" && (
                <div className="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {editingMsgId === msg.id ? (
                    <>
                      <button
                        onClick={() => {
                          onBranch(msg.id, editingContent);
                          setEditingMsgId(null);
                        }}
                        className="glass rounded-lg px-2 py-1 text-[10px] font-semibold border border-white/15 text-white/70 hover:text-white transition-colors"
                      >
                        Branch from here
                      </button>
                      <button
                        onClick={() => setEditingMsgId(null)}
                        className="text-white/30 hover:text-white/60 transition-colors"
                      >
                        <X size={10} />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingMsgId(msg.id);
                        setEditingContent(msg.content);
                      }}
                      className="text-white/20 hover:text-white/60 transition-colors"
                      title="Edit & branch from here"
                    >
                      <GitBranch size={11} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Per-panel metrics footer */}
      {lastAssistant && (
        <div className="px-4 py-2 border-t border-[rgba(255,255,255,0.05)] flex items-center gap-3 shrink-0">
          <span className="text-[10px] text-white/25">Last response:</span>
          <MetricPill label="latency" value={`${lastAssistant.latency}ms`} />
          <MetricPill label="tokens" value={`${lastAssistant.tokens}`} />
          <MetricPill label="cost" value={`$${lastAssistant.cost?.toFixed(5)}`} />
        </div>
      )}
    </div>
  );
}

// ─── Comparison Modal ─────────────────────────────────────────────────────────

function ComparisonModal({ panels, onClose }: { panels: Panel[]; onClose: () => void }) {
  const completedPanels = panels.map((p) => {
    const assistantMsgs = p.messages.filter((m) => m.role === "assistant" && !m.isStreaming);
    const withLatency = assistantMsgs.filter((m) => m.latency != null);
    const avgLatency = withLatency.length
      ? Math.round(withLatency.reduce((s, m) => s + (m.latency ?? 0), 0) / withLatency.length)
      : null;
    const totalTokens = assistantMsgs.reduce((s, m) => s + (m.tokens ?? 0), 0);
    const totalCost = assistantMsgs.reduce((s, m) => s + (m.cost ?? 0), 0);
    const ratedMsgs = assistantMsgs.filter((m) => m.rating != null);
    const avgQuality = ratedMsgs.length
      ? (ratedMsgs.reduce((s, m) => s + (m.rating ?? 0), 0) / ratedMsgs.length).toFixed(1)
      : null;
    const lastMsg = assistantMsgs.at(-1);
    return { panel: p, avgLatency, totalTokens, totalCost, avgQuality, lastPreview: lastMsg?.content.slice(0, 200) ?? "—" };
  });

  const minLatency = Math.min(...completedPanels.filter((p) => p.avgLatency != null).map((p) => p.avgLatency!));
  const minTokens = Math.min(...completedPanels.map((p) => p.totalTokens));
  const minCost = Math.min(...completedPanels.map((p) => p.totalCost));

  const exportJson = () => {
    const data = completedPanels.map((p) => ({
      model: p.panel.modelId,
      avgLatencyMs: p.avgLatency,
      totalTokens: p.totalTokens,
      totalCostUsd: p.totalCost,
      avgQuality: p.avgQuality,
      lastResponsePreview: p.lastPreview,
    }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `comparison-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportMarkdown = () => {
    const header = `| Metric | ${completedPanels.map((p) => p.panel.modelId).join(" | ")} |`;
    const sep = `|--------|${completedPanels.map(() => "--------|").join("")}`;
    const rows = [
      ["Avg Latency", completedPanels.map((p) => p.avgLatency != null ? `${p.avgLatency}ms` : "—")],
      ["Total Tokens", completedPanels.map((p) => String(p.totalTokens))],
      ["Est. Cost", completedPanels.map((p) => `$${p.totalCost.toFixed(5)}`)],
      ["Avg Quality", completedPanels.map((p) => p.avgQuality ?? "—")],
    ].map(([label, vals]) => `| ${label} | ${(vals as string[]).join(" | ")} |`);
    const md = [header, sep, ...rows].join("\n");
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `comparison-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ROWS: { label: string; render: (p: typeof completedPanels[0], i: number) => React.ReactNode }[] = [
    {
      label: "Model",
      render: (p) => (
        <span className="glass rounded-md px-2 py-1 text-[10px] font-bold text-white/60 border border-[rgba(255,255,255,0.1)] tracking-wider">
          {p.panel.modelId.slice(0, 20)}
        </span>
      ),
    },
    {
      label: "Responses",
      render: (p) => <span>{p.panel.messages.filter((m) => m.role === "assistant" && !m.isStreaming).length}</span>,
    },
    {
      label: "Avg Latency",
      render: (p) => (
        <span className="flex items-center gap-1.5">
          {p.avgLatency != null ? `${p.avgLatency}ms` : "—"}
          {p.avgLatency === minLatency && p.avgLatency != null && (
            <span className="text-[8px] font-bold bg-white/15 rounded px-1.5 py-0.5">BEST</span>
          )}
        </span>
      ),
    },
    {
      label: "Total Tokens",
      render: (p) => (
        <span className="flex items-center gap-1.5 font-mono">
          {p.totalTokens}
          {p.totalTokens === minTokens && p.totalTokens > 0 && (
            <span className="text-[8px] font-bold bg-white/15 rounded px-1.5 py-0.5">BEST</span>
          )}
        </span>
      ),
    },
    {
      label: "Est. Cost",
      render: (p) => (
        <span className="flex items-center gap-1.5 font-mono">
          ${p.totalCost.toFixed(5)}
          {p.totalCost === minCost && p.totalCost > 0 && (
            <span className="text-[8px] font-bold bg-white/15 rounded px-1.5 py-0.5">BEST</span>
          )}
        </span>
      ),
    },
    {
      label: "Avg Quality",
      render: (p) => <span>{p.avgQuality ?? "—"}</span>,
    },
    {
      label: "Last Response",
      render: (p) => (
        <span className="text-[11px] text-white/50 line-clamp-3">{p.lastPreview}</span>
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="glass-heavy rounded-3xl border border-[rgba(255,255,255,0.12)] w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col animate-slide-up shadow-glass"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.08)] shrink-0">
          <div>
            <h2 className="text-[16px] font-bold text-white">Model Comparison</h2>
            <p className="text-[11px] text-white/35 mt-0.5">Session results summary</p>
          </div>
          <button onClick={onClose} className="glass rounded-xl p-2 border border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/80 transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-6 py-4">
          <div className="space-y-2">
            {ROWS.map((row, ri) => (
              <div key={row.label} className={cn("flex items-start gap-4 rounded-xl px-3 py-3", ri % 2 === 1 && "bg-white/2")}>
                <span className="text-[11px] font-semibold text-white/40 uppercase tracking-widest w-32 shrink-0 pt-1">{row.label}</span>
                <div className="flex flex-1 gap-3">
                  {completedPanels.map((p, ci) => (
                    <div key={ci} className="flex-1 glass rounded-xl p-3 border border-[rgba(255,255,255,0.07)] text-[13px] text-white/80">
                      {row.render(p, ci)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 px-6 py-4 border-t border-[rgba(255,255,255,0.08)] shrink-0">
          <span className="text-[11px] text-white/30 mr-auto">Export comparison</span>
          <button
            onClick={exportJson}
            className="glass rounded-xl px-4 py-2 text-[12px] font-semibold text-white/60 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.2)] hover:text-white/80 transition-all duration-200"
          >
            Export JSON
          </button>
          <button
            onClick={exportMarkdown}
            className="glass rounded-xl px-4 py-2 text-[12px] font-semibold text-white/60 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.2)] hover:text-white/80 transition-all duration-200"
          >
            Export Markdown
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PlaygroundPage() {
  const toast = useToast();
  const [sessionName, setSessionName] = useState("Untitled Session");
  const [editingName, setEditingName] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "notes" | "history" | "prompts">("chat");
  const [notes, setNotes] = useState("");
  const [pastSessions, setPastSessions] = useState<SessionOut[]>([]);
  const { user } = useAuth();
  const [savedPrompts, setSavedPrompts] = useState<PromptOut[]>([]);
  const [promptSearch, setPromptSearch] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [backendLive, setBackendLive] = useState(false);
  const [preferences, setPreferences] = useState(defaults);
  const [more, setMore] = useState(false);
  const [liveModels, setLiveModels] = useState<CatalogueModel[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Enhancement C – image attach
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Enhancement K – drag reorder
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Enhancement I – variable substitution modal
  const [showVarModal, setShowVarModal] = useState(false);
  const [varTemplate, setVarTemplate] = useState("");
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [detectedVars, setDetectedVars] = useState<string[]>([]);

  // Enhancement I – detect & prompt for variables before injecting
  const injectPromptWithVars = useCallback((content: string) => {
    const matches = [...content.matchAll(/\{(\w+)\}/g)];
    const vars = [...new Set(matches.map((m) => m[1]))];
    if (vars.length > 0) {
      setVarTemplate(content);
      setDetectedVars(vars);
      setVarValues(Object.fromEntries(vars.map((v) => [v, ""])));
      setShowVarModal(true);
    } else {
      setPrompt(content);
    }
  }, []);

  const handleVarInsert = () => {
    let result = varTemplate;
    for (const [key, val] of Object.entries(varValues)) {
      result = result.replaceAll(`{${key}}`, val);
    }
    setPrompt(result);
    setShowVarModal(false);
  };

  // Enhancement C – file reader
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setAttachedImage(ev.target?.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Enhancement J – share session
  const shareSession = async () => {
    try {
      const data = {
        sessionName,
        panels: panels.map((p) => ({ modelId: p.modelId, messages: p.messages })),
      };
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(data))));
      const url = `${window.location.origin}/playground?session=${encoded}`;
      await navigator.clipboard.writeText(url);
      toast.toast("Share link copied to clipboard", "success");
    } catch {
      toast.toast("Failed to copy link", "error");
    }
  };

  // Enhancement D – branch from a user message (trim all panels, load new prompt)
  const handleBranch = useCallback((msgId: string, newContent: string) => {
    setPanels((ps) =>
      ps.map((p) => {
        const idx = p.messages.findIndex((m) => m.id === msgId);
        if (idx === -1) return p;
        return { ...p, messages: p.messages.slice(0, idx) };
      })
    );
    setPrompt(newContent);
    toast.toast("Branched — edit and send to continue", "success");
  }, [toast]);

  // Enhancement J – restore session from ?session= URL param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionParam = params.get("session");
    if (!sessionParam) return;
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob(sessionParam))));
      if (data.sessionName) setSessionName(data.sessionName);
      if (Array.isArray(data.panels) && data.panels.length) {
        setPanels(
          data.panels.map((p: { modelId: string; messages: Message[] }, i: number) => ({
            id: `restored-${i}`,
            modelId: p.modelId ?? "claude-3-5-sonnet",
            messages: Array.isArray(p.messages) ? p.messages : [],
            showSettings: false,
            showSystem: false,
            systemPrompt: "",
            temperature: 0.7,
            maxTokens: 2048,
            topP: 0.95,
          }))
        );
        toast.toast("Session restored from shared link", "success");
      }
    } catch {
      // malformed URL param — ignore
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    getPrompts().then(items => { if (active) setSavedPrompts(items); }).catch(() => { if (active) setSavedPrompts([]); });
    const prefs = readPreferences(user?.id);
    setPreferences(prefs);
    getCatalogueModels().then(models => {
      if (!active) return;
      setLiveModels(models);
      const requested = new URLSearchParams(location.search).get("model");
      setPanels(current => current.map((panel, index) => {
        if ((resumed.current && panel.modelId) || panel.messages.length || new URLSearchParams(location.search).has("id")) return panel;
        const usable = models.filter(m => m.available);
        const preferred = usable.filter(m => m.provider_slug === prefs.defaultProvider);
        const provider = new URLSearchParams(location.search).get("provider");
        const selected = (index === 0 && usable.find(m => (m.model_id === requested || modelKey(m) === requested) && (!provider || m.provider_slug === provider)))
          || preferred[index] || usable.find(m => modelKey(m) === panel.modelId || m.model_id === panel.modelId) || usable[index] || usable[0];
        return { ...panel, modelId: selected ? modelKey(selected) : "", temperature: prefs.defaultTemp };
      }));
    }).catch(() => { if (active) setLiveModels([]); });
    checkHealth().then((alive) => {
      if (!active) return;
      setBackendLive(alive);
      if (alive) {

        getSessions().then(items => { if (active) setPastSessions(items); }).catch(() => {});
      }
    });
    return () => { active = false; };
  }, [user]);

  const [panels, setPanels] = useState<Panel[]>([
    { id: "p1", modelId: "claude-3-5-sonnet", messages: [], showSettings: false, showSystem: false, systemPrompt: "", temperature: 0.7, maxTokens: 2048, topP: 0.95 },
    { id: "p2", modelId: "gpt-4o", messages: [], showSettings: false, showSystem: false, systemPrompt: "", temperature: 0.7, maxTokens: 2048, topP: 0.95 },
  ]);

  const updatePanel = (id: string, update: Partial<Panel>) => {
    if (update.modelId && panels.find(p => p.id === id)?.modelId !== update.modelId) stopGeneration();
    const shared = preferences.syncSettings ? Object.fromEntries(Object.entries(update).filter(([k]) => ["temperature","maxTokens","topP"].includes(k))) : {};
    setPanels(ps => ps.map(p => ({ ...p, ...(p.id === id ? update : shared) })));
  };

  const removePanel = (id: string) => {
    stopGeneration();
    setPanels((ps) => ps.filter((p) => p.id !== id));
  };

  const addPanel = () => {
    if (panels.length >= 4) return;
    const allModels = liveModels.filter(m => m.available).map(modelKey);
    if (!allModels.length) return;
    const unusedModelId = allModels.find((id) => !panels.some((p) => p.modelId === id)) ?? allModels[0];
    setPanels((ps) => [
      ...ps,
      { id: `p${Date.now()}`, modelId: unusedModelId, messages: [], showSettings: false, showSystem: false, systemPrompt: "", temperature: preferences.defaultTemp, maxTokens: 2048, topP: 0.95 },
    ]);
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setSending(false);
    setPanels((ps) =>
      ps.map((p) => ({
        ...p,
        messages: p.messages.map((m) =>
          m.isStreaming ? { ...m, isStreaming: false } : m
        ),
      }))
    );
  };

  const sessionRequest = useRef(0);
  const loadPastSession = useCallback(async (sessionId: number) => {
    const request = ++sessionRequest.current;
    try {
      const detail = await getSession(sessionId);
      if (request !== sessionRequest.current) return;
      setNotes(detail.notes ?? "");
      setSessionId(detail.id);
      setSessionName(detail.name);
      const modelIds = [...new Set([...detail.model_ids,...detail.messages.flatMap(m=>m.model_id ? [m.model_id] : [])])];
      if (!modelIds.length) modelIds.push("");
      const newPanels: Panel[] = modelIds.map((modelId, i) => {
        const panelMessages: Message[] = detail.messages
          .filter((m) => m.model_id === modelId || (!m.model_id && m.role === "user"))
          .map((m) => ({
            id: String(m.id),
            backendId: m.id,
            rating: m.rating === 1 || m.rating === -1 ? m.rating : undefined,
            role: m.role as "user" | "assistant",
            content: m.content,
          }));
        return {
          id: `restored-${i}`,
          modelId,
          messages: panelMessages,
          showSettings: false,
          showSystem: false,
          systemPrompt: "",
          temperature: 0.7,
          maxTokens: 2048,
          topP: 0.95,
        };
      });
      const snapshot = detail.workspace;
      if (snapshot?.panels?.length) {
        const restored: Panel[] = (snapshot.panels as Panel[]).map(p=>({...p,messages:p.messages.map(m=>({...m,isStreaming:false}))}));
        for (const panel of newPanels) {
          const newer = panel.messages.filter(m=>(m.backendId ?? 0)>snapshot.last_message_id);
          if (!newer.length) continue;
          const target = restored.find(p=>p.modelId===panel.modelId);
          if (target) target.messages.push(...newer);
          else restored.push({...panel,id:"history-"+panel.id,messages:newer});
        }
        setPanels(restored);
      } else setPanels(newPanels);
      setPrompt(snapshot?.prompt ?? "");
      setAttachedImage(snapshot?.image ?? null);
      window.history.replaceState(null,"","?id="+detail.id);
      setActiveTab("chat");
    } catch {
      if (request !== sessionRequest.current) return;
      toast.toast("Could not open session", "error");
    }
  }, [toast.toast]);

  const draftKey = "playground-work:"+ (user?.id ?? "guest");
  const [draftReady,setDraftReady] = useState(false);
  const draftId = useRef("");
  const draftPrefix = draftKey+":";
  const [otherDrafts,setOtherDrafts] = useState<{key:string;name:string}[]>([]);
  const [incoming,setIncoming] = useState("");
  const [draftStatus,setDraftStatus] = useState("");
  type Workspace = {panels:Panel[];prompt:string;notes:string;sessionName:string;sessionId:number|null;attachedImage:string|null};
  const resumed = useRef(false);
  const [draftError,setDraftError] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const id = Number(params.get("id"));
    let active = true;
    async function restore() {
      try {
        const raw = sessionStorage.getItem(draftKey);
        const explicit = ["new","session","model","id"].some(k=>params.has(k));
        const last = sessionStorage.getItem(draftKey+":active");
        const requested = params.get("draft");
        const pick = requested && requested.startsWith(draftPrefix) ? requested : last;
        let draft = pick ? await readDraft<Workspace>(pick) : raw && JSON.parse(raw);
        if (!active) return;
        const reuse = draft && (!explicit || (id && draft.sessionId===id));
        draftId.current = reuse && pick ? pick : draftPrefix+crypto.randomUUID();
        sessionStorage.setItem(draftKey+":active",draftId.current);
        if (!reuse) draft = undefined;
        const summaries = (await listDrafts(draftPrefix)).filter(d => d.key !== draftId.current);
        if (!active) return;
        setOtherDrafts(summaries);
        if (!active) return;
        if (draft?.panels?.length && !["session","model","new"].some(k=>params.has(k)) && (!id || draft.sessionId === id)) {
          resumed.current = true;
          setPanels(draft.panels.map((p:Panel)=>({...p,messages:p.messages.map(m=>({...m,isStreaming:false}))})));
          setPrompt(draft.prompt);setNotes(draft.notes);setSessionName(draft.sessionName);
          setSessionId(draft.sessionId);setAttachedImage(draft.attachedImage);
          return;
        }
        if (user && Number.isSafeInteger(id) && id > 0) await loadPastSession(id);
        if (params.has("new")) window.history.replaceState(null,"","/playground");
      } finally {if(active)setDraftReady(true);}
    }
    restore().catch(()=>setDraftError(true));
    return () => { active=false; sessionRequest.current++; };
  }, [draftKey,user,loadPastSession]);

  const pendingDraft = useRef<Workspace|null>(null);
  const flushDraft = useCallback(() => {
    const value = pendingDraft.current;
    if (!value || !draftId.current) return;
    pendingDraft.current=null;
    writeDraft(draftId.current,value).then(()=>{setDraftStatus("Draft saved on device");setDraftError(false);})
      .catch(()=>setDraftError(true));
  },[]);
  useEffect(()=>{
    window.addEventListener("pagehide",flushDraft);
    return ()=>{window.removeEventListener("pagehide",flushDraft);abortControllerRef.current?.abort();flushDraft();};
  },[flushDraft]);
  useEffect(()=>{
    if (!draftReady) return;
    pendingDraft.current={panels,prompt,notes,sessionName,sessionId,attachedImage};
    setDraftStatus("Saving draft…");
    if (!sending) {flushDraft();return;}

  },[draftReady,panels,prompt,notes,sessionName,sessionId,attachedImage,sending,flushDraft]);
  useEffect(()=>{if (!sending) return;const timer=setInterval(flushDraft,500);return ()=>clearInterval(timer);},[sending,flushDraft]);
  // Enhancement I – inject prompt from prompts page (with variable detection)
  useEffect(() => {
    if (!draftReady) return;
    const raw = sessionStorage.getItem(promptTransferKey());
    if (raw) {
      try {
        const { content } = JSON.parse(raw);
        sessionStorage.removeItem(promptTransferKey());
        if (prompt.trim()) {setIncoming(content);return;}
        injectPromptWithVars(content);
        if (![...content.matchAll(/\{(\w+)\}/g)].length) {
          toast.toast("Prompt loaded", "success");
        }
      } catch {}
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftReady]);

  const sendMessage = useCallback(async () => {
    if ((!prompt.trim() && !attachedImage) || sending) return;
    if (!liveModels.length) { toast.toast("Model catalogue unavailable", "error"); return; }
    const chosen = (id: string) => {const matches=liveModels.filter(m=>m.available && (modelKey(m)===id || m.model_id===id));return matches.length===1 ? matches[0] : undefined;};
    if (panels.some(p => !chosen(p.modelId))) { toast.toast("Select a model from a connected provider in each panel", "error"); return; }
    const userMsg = prompt.trim();
    const imageSnapshot = attachedImage;
    setPrompt("");
    setAttachedImage(null); // Enhancement C: clear image after send
    setSending(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userMsgId = `u${Date.now()}`;
    const streamingIds = panels.map((p) => ({ panelId: p.id, msgId: `a${Date.now()}-${p.id}` }));
    const panelSnapshot = [...panels];

    // Enhancement C: build user message with optional imageUrl
    const userMsgObj: Message = {
      id: userMsgId,
      role: "user" as const,
      content: userMsg,
      ...(imageSnapshot ? { imageUrl: imageSnapshot } : {}),
    };

    setPanels((ps) =>
      ps.map((p) => {
        const sid = streamingIds.find((s) => s.panelId === p.id)!;
        return {
          ...p,
          messages: [
            ...p.messages,
            userMsgObj,
            { id: sid.msgId, role: "assistant" as const, content: "", isStreaming: true },
          ],
        };
      })
    );

    let activeSessionId = sessionId;
    if (preferences.autoSave && backendLive && !activeSessionId) {
      try {
        const s = await createSession(sessionName, panelSnapshot.map((p) => p.modelId));
        setSessionId(s.id);
        activeSessionId = s.id;
        setPastSessions(items=>[s,...items]);
        window.history.replaceState(null,"","?id="+s.id);
      } catch {
        toast.toast("Autosave failed. Use Save session to keep this conversation.","error");
      }
    }

    let completedCount = 0;

    panelSnapshot.forEach((panel) => {
      const { msgId } = streamingIds.find((s) => s.panelId === panel.id)!;
      const toChatMessage = (m: Message) => ({
        role: m.role,
        content: m.imageUrl ? [
          { type: "text" as const, text: m.content },
          { type: "image_url" as const, image_url: { url: m.imageUrl } },
        ] : m.content,
      });
      let buffered = "";
      const historyMessages = panel.messages.map(toChatMessage);
      const systemMessages = panel.systemPrompt.trim()
        ? [{ role: "system" as const, content: panel.systemPrompt.trim() }]
        : [];

      {
        streamChat({
          sessionId: preferences.autoSave ? activeSessionId ?? undefined : undefined,
          modelId: chosen(panel.modelId)!.model_id,
          providerSlug: chosen(panel.modelId)!.provider_slug,
          selectionId: panel.modelId,
          messages: [...systemMessages, ...historyMessages, toChatMessage(userMsgObj)],
          temperature: panel.temperature,
          maxTokens: panel.maxTokens,
          topP: panel.topP,
          signal: controller.signal,
          onDelta: (delta) => {
            if(controller.signal.aborted) return;
            if (!preferences.streaming) { buffered += delta; return; }
            setPanels((ps) =>
              ps.map((p) =>
                p.id === panel.id
                  ? { ...p, messages: p.messages.map((m) => m.id === msgId ? { ...m, content: m.content + delta } : m) }
                  : p
              )
            );
          },
          onDone: (meta) => {
            if(controller.signal.aborted) return;
            setPanels((ps) =>
              ps.map((p) =>
                p.id === panel.id
                  ? {
                      ...p,
                      messages: p.messages.map((m) =>
                        m.id === msgId
                          ? { ...m, isStreaming: false, backendId: meta.message_id, content: preferences.streaming ? m.content : buffered, latency: meta.latency_ms, tokens: meta.input_tokens + meta.output_tokens, cost: meta.cost_usd }
                          : m
                      ),
                    }
                  : p
              )
            );
            completedCount++;
            if (completedCount === panelSnapshot.length) setSending(false);
          },
          onError: (err) => {
            if(controller.signal.aborted) return;
            if (err.name === "AbortError") return;
            setPanels((ps) =>
              ps.map((p) =>
                p.id === panel.id
                  ? { ...p, messages: p.messages.map((m) => m.id === msgId ? { ...m, content: `Error: ${err.message}`, isStreaming: false } : m) }
                  : p
              )
            );
            completedCount++;
            if (completedCount === panelSnapshot.length) setSending(false);
          },
        });
      }
    });
  }, [prompt, attachedImage, sending, panels, backendLive, sessionId, sessionName, liveModels, preferences, toast]);

  const [saving,setSaving] = useState(false);
  async function saveWork() {
    if (!user) {toast.toast("Sign in to save this session","error");return;}
    setSaving(true);
    try {
      const ids = panels.map(p=>p.modelId);
      const id = sessionId ?? (await createSession(sessionName,ids)).id;
      setSessionId(id);
      const saved = await updateSession(id,{name:sessionName,notes,model_ids:ids,workspace:{panels,prompt,image:attachedImage}});
      setPastSessions(items=>[saved,...items.filter(s=>s.id!==id)]);
      window.history.replaceState(null,"","?id="+id);
      toast.toast("Session saved","success");
    } catch {toast.toast("Could not save session. Your work is still open.","error");}
    finally {setSaving(false);}
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const exportSession = () => {
    const date = new Date().toISOString().slice(0, 10);
    const slug = sessionName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const md = panels.map((p, i) => {
      const lines = [`## Panel ${i + 1} — ${p.modelId}`, ""];
      for (const m of p.messages) {
        lines.push(`**${m.role === "user" ? "User" : "Assistant"}:** ${m.content}`, "");
      }
      return lines.join("\n");
    }).join("\n---\n\n");
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-${date}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] animate-fade-in">
      {/* Session top bar */}
      <div className="flex items-center gap-3 px-6 py-3 border-b border-[rgba(255,255,255,0.07)] shrink-0">
        {editingName ? (
          <input
            autoFocus
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            onBlur={() => setEditingName(false)}
            onKeyDown={(e) => e.key === "Enter" && setEditingName(false)}
            className="bg-transparent text-[14px] font-bold text-white outline-none border-b border-white/30 pb-0.5"
          />
        ) : (
          <button
            onClick={() => setEditingName(true)}
            className="text-[14px] font-bold text-white/90 hover:text-white transition-colors"
          >
            {sessionName}
          </button>
        )}

        {panels.length < 4 && (
          <button
            onClick={addPanel}
            className="flex items-center gap-1.5 glass rounded-xl px-3 py-1.5 text-[11px] font-semibold text-white/50 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.2)] hover:text-white/80 transition-all duration-200"
          >
            <Plus size={12} />
            <span className="hidden sm:inline">Add Model</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            onClick={() => setActiveTab(activeTab === "history" ? "chat" : "history")}
            className={cn(
              "glass rounded-xl p-2 border transition-all duration-200",
              activeTab === "history"
                ? "border-[rgba(255,255,255,0.2)] text-white/80 bg-[rgba(255,255,255,0.07)]"
                : "border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/70"
            )}
            title="Session History"
          >
            <History size={13} />
          </button>
          <button
            onClick={() => setActiveTab(activeTab === "prompts" ? "chat" : "prompts")}
            className={cn(
              "glass rounded-xl p-2 border transition-all duration-200",
              activeTab === "prompts"
                ? "border-[rgba(255,255,255,0.2)] text-white/80 bg-[rgba(255,255,255,0.07)]"
                : "border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/70"
            )}
            title="Browse Prompts"
          >
            <BookOpen size={13} />
          </button>
          {panels.some((p) => p.messages.some((m) => m.role === "assistant" && !m.isStreaming && m.latency)) && (
            <button
              onClick={() => setShowComparison(true)}
              className="flex items-center gap-1.5 glass rounded-xl px-3 py-2 border border-[rgba(255,255,255,0.12)] hover:border-[rgba(255,255,255,0.25)] text-white/60 hover:text-white/90 text-[11px] font-semibold transition-all duration-200"
              title="Compare results"
            >
              <BarChart2 size={12} />
              Compare
            </button>
          )}
          {incoming && <div>Incoming prompt <button onClick={()=>{injectPromptWithVars(prompt+"\n\n"+incoming);setIncoming("");}}>Append</button> <button onClick={()=>{injectPromptWithVars(incoming);setIncoming("");}}>Replace</button></div>}
          <small>{draftStatus}</small>
          {draftError && <span role="alert">Draft storage unavailable. Use Save session.</span>}
          <button disabled={sending || saving} onClick={saveWork} className="glass rounded-xl px-3 py-2 text-xs">{saving ? "Saving…" : "Save session"}</button>
          <button disabled={sending || saving} onClick={()=>{setActiveTab("history");getSessions().then(setPastSessions).catch(()=>toast.toast("Could not load history","error"));}} className="glass rounded-xl px-3 py-2 text-xs">Session history</button>
          <button
            onClick={shareSession}
            className="hidden sm:flex glass rounded-xl p-2 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.2)] text-white/40 hover:text-white/70 transition-all duration-200"
            title="Copy share link"
          >
            <Share2 size={13} />
          </button>
          <button
            onClick={exportSession}
            className="glass rounded-xl p-2 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.2)] text-white/40 hover:text-white/70 transition-all duration-200"
            title="Export as Markdown"
          >
            <Download size={13} />
          </button>
          <div className="relative"><button aria-label="More actions" aria-expanded={more} onClick={() => setMore(!more)} className="glass rounded-xl p-2"><MoreHorizontal size={14}/></button>
            {more && <div className="surface absolute right-0 z-50 w-44 rounded-xl p-3 space-y-2 text-sm">
              <a className="block" href="/favourites">Favourite models</a>
              <button onClick={() => {setActiveTab("notes"); setMore(false);}}>Session notes</button>
            </div>}</div>
        </div>
      </div>

      {/* Panels */}
      <div className="flex-1 flex gap-3 p-4 overflow-hidden min-h-0">
        {/* Chat panels */}
        <div className="flex flex-1 gap-3 min-w-0">
          {panels.length > 1 && (
            <div className="flex md:hidden w-full absolute top-0 left-0 justify-center pointer-events-none">
              <span className="text-[10px] text-white/25 bg-black/40 px-2 py-0.5 rounded-full">
                {panels.length} panels · side-by-side on desktop
              </span>
            </div>
          )}
          {/* Enhancement K – drag-to-reorder wrappers */}
          {panels.map((panel, idx) => (
            <div
              key={panel.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex === null || dragIndex === idx) { setDragIndex(null); return; }
                setPanels((ps) => {
                  const arr = [...ps];
                  [arr[dragIndex], arr[idx]] = [arr[idx], arr[dragIndex]];
                  return arr;
                });
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={cn(
                "flex-1 min-w-0 flex transition-opacity duration-150",
                idx > 0 ? "hidden md:flex" : "",
                dragIndex === idx && "opacity-40",
                dragIndex !== null && dragIndex !== idx && "ring-2 ring-white/20 rounded-2xl"
              )}
            >
              <PlaygroundPanel
                panel={panel}
                onRated={(id, score) => setPanels(current => current.map(p => p.id === panel.id
                  ? { ...p, messages: p.messages.map(m => m.id === id ? { ...m, rating: score } : m) } : p))}
                onUpdate={(u) => updatePanel(panel.id, u)}
                onRemove={() => removePanel(panel.id)}
                canRemove={panels.length > 1}
                liveModels={liveModels}
                onBranch={handleBranch}
                className="flex-1"
              />
            </div>
          ))}
        </div>

        {/* Notes sidebar */}
        {activeTab === "notes" && (
          <div className="w-72 glass rounded-2xl border border-[rgba(255,255,255,0.08)] flex flex-col shrink-0 animate-slide-in-right">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(255,255,255,0.06)]">
              <span className="text-[12px] font-semibold text-white/70">Session Notes</span>
              <button onClick={() => setActiveTab("chat")} className="text-white/30 hover:text-white/70">
                <X size={13} />
              </button>
            </div>
            <textarea
              className="flex-1 bg-transparent text-[12px] text-white/70 p-4 outline-none resize-none placeholder-white/20 leading-relaxed"
              placeholder="Jot down observations, ratings, or anything else..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        )}

        {/* Prompts sidebar */}
        {activeTab === "prompts" && (
          <div className="w-72 glass rounded-2xl border border-[rgba(255,255,255,0.08)] flex flex-col shrink-0 animate-slide-in-right">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(255,255,255,0.06)]">
              <span className="text-[12px] font-semibold text-white/70">Prompt Library</span>
              <button onClick={() => setActiveTab("chat")} className="text-white/30 hover:text-white/70">
                <X size={13} />
              </button>
            </div>
            <div className="px-3 py-2 border-b border-[rgba(255,255,255,0.05)]">
              <div className="relative">
                <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/30" />
                <input
                  value={promptSearch}
                  onChange={(e) => setPromptSearch(e.target.value)}
                  placeholder="Search prompts..."
                  className="w-full bg-white/5 rounded-lg pl-7 pr-3 py-2 text-[11px] text-white/70 placeholder-white/25 outline-none border border-[rgba(255,255,255,0.08)] focus:border-[rgba(255,255,255,0.2)]"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {savedPrompts.filter((p) => {
                const q = promptSearch.toLowerCase();
                return !q || p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q);
              }).map((p) => {
                // Enhancement I – variable count badge
                const varCount = (p.body.match(/\{(\w+)\}/g) ?? []).length;
                return (
                  <div key={p.id} className="px-4 py-3 border-b border-[rgba(255,255,255,0.04)] hover:bg-[rgba(255,255,255,0.04)] transition-colors group">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-white/80 truncate">{p.title}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-[9px] font-semibold text-white/35 border border-white/10 rounded-full px-1.5 py-0.5">{p.category}</span>
                          {varCount > 0 && (
                            <span className="text-[9px] font-semibold text-amber-400/70 border border-amber-400/20 rounded-full px-1.5 py-0.5 bg-amber-400/5">
                              {varCount} var{varCount !== 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-white/35 mt-1.5 line-clamp-2 leading-relaxed">{p.body.slice(0, 80)}</p>
                      </div>
                      <button
                        onClick={() => {
                          if (prompt.trim()) {setIncoming(p.body);setActiveTab("chat");return;}
                          injectPromptWithVars(p.body);
                          setActiveTab("chat");
                          if (!p.body.match(/\{(\w+)\}/g)) {
                            toast.toast("Prompt loaded", "success");
                          }
                        }}
                        className="shrink-0 glass rounded-lg px-2 py-1.5 text-[10px] font-semibold border border-[rgba(255,255,255,0.12)] text-white/60 hover:text-white hover:border-[rgba(255,255,255,0.25)] transition-all duration-200 opacity-0 group-hover:opacity-100"
                      >
                        Insert
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* History sidebar */}
        {activeTab === "history" && (
          <div className="w-72 glass rounded-2xl border border-[rgba(255,255,255,0.08)] flex flex-col shrink-0 animate-slide-in-right">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(255,255,255,0.06)]">
              <span className="text-[12px] font-semibold text-white/70">Past Sessions</span>
              <button onClick={() => setActiveTab("chat")} className="text-white/30 hover:text-white/70">
                <X size={13} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {otherDrafts.map(({key,name})=><a className="block px-4 py-2 underline" key={key} href={"/playground?draft="+encodeURIComponent(key)}>Device draft · {name}</a>)}
              {pastSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-white/25 p-4 text-center">
                  <Clock size={20} className="mb-2 opacity-40" />
                  <p className="text-[11px]">No past sessions yet</p>
                  <p className="text-[10px] mt-1 opacity-60">Sessions appear here after you send a message</p>
                </div>
              ) : (
                pastSessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => window.location.assign("/playground?id="+s.id)}
                    className="w-full text-left px-4 py-3 border-b border-[rgba(255,255,255,0.04)] hover:bg-[rgba(255,255,255,0.04)] transition-colors group"
                  >
                    <div className="text-[11px] font-semibold text-white/70 group-hover:text-white/90 truncate">{s.name}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] text-white/30">{s.message_count} msgs</span>
                      <span className="text-[10px] text-white/20">·</span>
                      <span className="text-[10px] text-white/30">{new Date(s.updated_at).toLocaleDateString()}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {showComparison && (
        <ComparisonModal panels={panels} onClose={() => setShowComparison(false)} />
      )}

      {/* Enhancement I – variable fill modal */}
      {showVarModal && (
        <VariableFillModal
          vars={detectedVars}
          values={varValues}
          onChange={(key, val) => setVarValues((v) => ({ ...v, [key]: val }))}
          onInsert={handleVarInsert}
          onClose={() => setShowVarModal(false)}
        />
      )}

      {/* Input area */}
      <div className="px-4 pb-4 shrink-0">
        <div className="glass-heavy rounded-2xl border border-[rgba(255,255,255,0.12)] overflow-hidden">
          {/* Tab bar */}
          <div className="flex items-center gap-1 px-4 pt-3 pb-1">
            {(["chat", "notes"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "text-[10px] font-semibold capitalize px-3 py-1.5 rounded-lg transition-all duration-200",
                  activeTab === tab
                    ? "glass text-white/80 border border-[rgba(255,255,255,0.12)]"
                    : "text-white/30 hover:text-white/60"
                )}
              >
                {tab === "notes" && <StickyNote size={10} className="inline mr-1" />}
                {tab}
              </button>
            ))}
            <div className="ml-auto text-[10px] text-white/25 font-mono">
              {prompt.length > 0 && `${Math.round(prompt.length / 4)} tokens`}
            </div>
          </div>

          {/* Enhancement C – image thumbnail preview */}
          {attachedImage && (
            <div className="px-4 pt-2 flex items-center gap-2">
              <div className="relative">
                <img
                  src={attachedImage}
                  alt="attachment"
                  className="w-16 h-16 rounded-xl object-cover border border-white/15"
                />
                <button
                  onClick={() => setAttachedImage(null)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-black/80 rounded-full flex items-center justify-center text-white/70 hover:text-white border border-white/20 transition-colors"
                >
                  <X size={9} />
                </button>
              </div>
              <span className="text-[10px] text-white/35">Image attached</span>
            </div>
          )}

          {/* Textarea row */}
          <div className="flex items-end gap-3 px-4 py-3">
            {/* Enhancement C – paperclip button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="glass rounded-xl p-2.5 border border-[rgba(255,255,255,0.08)] text-white/35 hover:text-white/70 hover:border-[rgba(255,255,255,0.2)] transition-all duration-200 shrink-0"
              title="Attach image"
            >
              <Paperclip size={14} />
            </button>
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={2}
              placeholder="Enter your prompt… (Shift+Enter for new line)"
              className="flex-1 bg-transparent text-[13px] text-white/85 placeholder-white/20 outline-none resize-none leading-relaxed font-medium"
            />
            {sending ? (
              <button
                onClick={stopGeneration}
                className="glass-md rounded-xl p-3 border border-[rgba(255,255,255,0.25)] hover:bg-white/15 hover:border-white/40 text-white transition-all duration-200 flex items-center justify-center"
                title="Stop generation"
              >
                <Square size={16} />
              </button>
            ) : (
              <button
                onClick={sendMessage}
                disabled={!prompt.trim() && !attachedImage}
                className={cn(
                  "glass-md rounded-xl p-3 border transition-all duration-200 flex items-center justify-center",
                  (prompt.trim() || attachedImage)
                    ? "border-[rgba(255,255,255,0.25)] hover:bg-white/15 hover:border-white/40 text-white"
                    : "border-[rgba(255,255,255,0.08)] text-white/25"
                )}
              >
                <Send size={16} />
              </button>
            )}
          </div>
        </div>
        {/* Enhancement C – hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageSelect}
        />
      </div>
    </div>
  );
}
