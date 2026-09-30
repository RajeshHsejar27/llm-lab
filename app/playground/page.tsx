"use client";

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
} from "lucide-react";
import { MODELS, PROVIDERS } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import {
  streamChat,
  createSession,
  getSessions,
  getSession,
  getModels,
  createRating,
  type ModelOut,
  type SessionOut,
  checkHealth,
} from "@/lib/api-client";

const MOCK_RESPONSES: Record<string, string[]> = {
  default: [
    "I'd be happy to help with that. Let me walk you through the key concepts step by step.\n\nFirst, let's understand the fundamental principles at play here. The architecture relies on attention mechanisms that allow the model to weigh the importance of different tokens when generating each output token.\n\nThe transformer's self-attention computes query, key, and value projections for each token, enabling it to capture long-range dependencies far more effectively than recurrent architectures like LSTMs.",
    "That's a great question. Here's my analysis:\n\n1. **Performance**: The approach scales well with modern hardware due to its parallelizable nature.\n2. **Accuracy**: Empirically, this method achieves state-of-the-art results on most benchmarks.\n3. **Tradeoffs**: Memory usage grows quadratically with sequence length, which is the primary limitation for very long contexts.\n\nI'd recommend starting with the standard implementation and optimizing from there based on your specific constraints.",
    "Based on the information provided, here is a concise summary:\n\nThe solution involves three main components:\n- **Input preprocessing**: Normalize and tokenize the raw data\n- **Model inference**: Pass tokens through the transformer layers\n- **Output decoding**: Apply temperature sampling to generate diverse outputs\n\nLet me know if you'd like me to dive deeper into any of these steps.",
  ],
};

function getRandomResponse() {
  const arr = MOCK_RESPONSES.default;
  return arr[Math.floor(Math.random() * arr.length)];
}

interface Message {
  id: string;
  backendId?: number;
  role: "user" | "assistant";
  content: string;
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
  temperature: number;
  maxTokens: number;
  topP: number;
}

function ModelSelector({
  value,
  onChange,
  liveModels,
}: {
  value: string;
  onChange: (id: string) => void;
  liveModels: ModelOut[];
}) {
  const [open, setOpen] = useState(false);

  const displayModels = liveModels.length
    ? liveModels.map((m) => ({
        id: m.model_id,
        name: m.display_name,
        provider: m.provider_slug,
        icon: m.provider_slug.slice(0, 2).toUpperCase(),
        contextLength: m.context_length ?? 0,
        costIn: m.cost_input_per_1k,
      }))
    : MODELS.map((m) => ({
        id: m.id,
        name: m.name,
        provider: m.provider,
        icon: PROVIDERS.find((p) => p.id === m.provider)?.icon ?? "??",
        contextLength: m.contextLength,
        costIn: m.costIn,
      }));

  const model = displayModels.find((m) => m.id === value);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 glass rounded-xl px-3 py-2 text-[11px] font-semibold text-white/80 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.22)] transition-all duration-200"
      >
        <span className="glass rounded-md px-1.5 py-0.5 text-[9px] font-bold text-white/40 border border-[rgba(255,255,255,0.08)] tracking-widest">
          {model?.icon ?? "??"}
        </span>
        {model?.name ?? "Select model"}
        <ChevronDown size={11} className="text-white/40" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-72 glass-heavy rounded-2xl border border-[rgba(255,255,255,0.12)] z-50 overflow-hidden animate-slide-up shadow-glass">
          <div className="px-3 py-2 border-b border-[rgba(255,255,255,0.07)]">
            <p className="text-[10px] text-white/30 font-semibold uppercase tracking-widest">
              Select Model
            </p>
          </div>
          <div className="overflow-y-auto max-h-72">
            {displayModels.map((m) => (
              <button
                key={m.id}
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
                    {(m.contextLength / 1000).toFixed(0)}K ctx ·{" "}
                    {m.costIn === 0 ? "Free" : `$${m.costIn}/1K`}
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

function PlaygroundPanel({
  panel,
  onUpdate,
  onRemove,
  canRemove,
  liveModels,
  backendLive,
}: {
  panel: Panel;
  onUpdate: (p: Partial<Panel>) => void;
  onRemove: () => void;
  canRemove: boolean;
  liveModels: ModelOut[];
  backendLive: boolean;
}) {
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [panel.messages]);

  const lastAssistant = panel.messages.filter((m) => m.role === "assistant").at(-1);

  const handleRate = async (msg: Message, score: 1 | -1) => {
    if (msg.rating === score) return;
    onUpdate({
      messages: panel.messages.map((m) =>
        m.id === msg.id ? { ...m, rating: score } : m
      ),
    });
    if (backendLive && msg.backendId) {
      try {
        await createRating(msg.backendId, score);
      } catch {
        // silently fail — UI already updated
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col glass rounded-2xl border border-[rgba(255,255,255,0.09)] overflow-hidden min-w-0">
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
            { label: "Temperature", key: "temperature" as const, min: 0, max: 2, step: 0.05 },
            { label: "Top-P", key: "topP" as const, min: 0, max: 1, step: 0.05 },
            { label: "Max Tokens", key: "maxTokens" as const, min: 256, max: 8192, step: 256 },
          ].map((s) => (
            <div key={s.key} className="flex items-center gap-3">
              <span className="text-[10px] text-white/40 w-28 font-medium">{s.label}</span>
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
          <div key={msg.id} className={cn("flex gap-3 animate-slide-up", msg.role === "user" && "flex-row-reverse")}>
            <div className={cn(
              "w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-bold shrink-0",
              msg.role === "user"
                ? "glass-md border border-[rgba(255,255,255,0.12)] text-white/60"
                : "bg-white/10 border border-[rgba(255,255,255,0.12)] text-white/40"
            )}>
              {msg.role === "user" ? "U" : "AI"}
            </div>
            <div className={cn(
              "max-w-[85%] rounded-2xl px-4 py-3",
              msg.role === "user"
                ? "glass-md border border-[rgba(255,255,255,0.1)] text-white/90"
                : "glass border border-[rgba(255,255,255,0.07)] text-white/80"
            )}>
              <p className={cn("text-[12px] leading-relaxed whitespace-pre-wrap", msg.isStreaming && "streaming-cursor")}>
                {msg.content}
              </p>
              {msg.role === "assistant" && !msg.isStreaming && msg.latency && (
                <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-[rgba(255,255,255,0.06)]">
                  <MetricPill label="⏱" value={`${msg.latency}ms`} />
                  <MetricPill label="⬡" value={`${msg.tokens} tok`} />
                  <MetricPill label="$" value={`${msg.cost?.toFixed(5)}`} />
                  <div className="ml-auto flex items-center gap-1">
                    <button className="text-white/25 hover:text-white/60 transition-colors" onClick={() => navigator.clipboard.writeText(msg.content)}>
                      <Copy size={11} />
                    </button>
                    <button
                      onClick={() => handleRate(msg, 1)}
                      className={cn("transition-colors", msg.rating === 1 ? "text-white/80" : "text-white/25 hover:text-white/70")}
                    >
                      <ThumbsUp size={11} />
                    </button>
                    <button
                      onClick={() => handleRate(msg, -1)}
                      className={cn("transition-colors", msg.rating === -1 ? "text-white/80" : "text-white/25 hover:text-white/70")}
                    >
                      <ThumbsDown size={11} />
                    </button>
                  </div>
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

export default function PlaygroundPage() {
  const [sessionName, setSessionName] = useState("Untitled Session");
  const [editingName, setEditingName] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "notes" | "history">("chat");
  const [notes, setNotes] = useState("");
  const [pastSessions, setPastSessions] = useState<SessionOut[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [backendLive, setBackendLive] = useState(false);
  const [liveModels, setLiveModels] = useState<ModelOut[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    checkHealth().then((alive) => {
      setBackendLive(alive);
      if (alive) {
        getModels().then((ms) => { if (ms.length) setLiveModels(ms); }).catch(() => {});
        getSessions().then(setPastSessions).catch(() => {});
      }
    });
  }, []);

  const [panels, setPanels] = useState<Panel[]>([
    { id: "p1", modelId: "claude-3-5-sonnet", messages: [], showSettings: false, temperature: 0.7, maxTokens: 2048, topP: 0.95 },
    { id: "p2", modelId: "gpt-4o", messages: [], showSettings: false, temperature: 0.7, maxTokens: 2048, topP: 0.95 },
  ]);

  const updatePanel = (id: string, update: Partial<Panel>) => {
    setPanels((ps) => ps.map((p) => (p.id === id ? { ...p, ...update } : p)));
  };

  const removePanel = (id: string) => {
    setPanels((ps) => ps.filter((p) => p.id !== id));
  };

  const addPanel = () => {
    if (panels.length >= 4) return;
    const allModels = liveModels.length ? liveModels.map((m) => m.model_id) : MODELS.map((m) => m.id);
    const unusedModelId = allModels.find((id) => !panels.some((p) => p.modelId === id)) ?? allModels[0];
    setPanels((ps) => [
      ...ps,
      { id: `p${Date.now()}`, modelId: unusedModelId, messages: [], showSettings: false, temperature: 0.7, maxTokens: 2048, topP: 0.95 },
    ]);
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setSending(false);
    // Mark any still-streaming messages as done
    setPanels((ps) =>
      ps.map((p) => ({
        ...p,
        messages: p.messages.map((m) =>
          m.isStreaming ? { ...m, isStreaming: false } : m
        ),
      }))
    );
  };

  const loadPastSession = async (s: SessionOut) => {
    try {
      const detail = await getSession(s.id);
      setSessionId(detail.id);
      setSessionName(detail.name);
      // Re-hydrate panels from messages (one panel per model used)
      const modelIds = detail.model_ids.length ? detail.model_ids : [panels[0].modelId];
      const newPanels: Panel[] = modelIds.map((modelId, i) => {
        const panelMessages: Message[] = detail.messages
          .filter((m) => m.model_id === modelId || m.role === "user")
          .map((m) => ({
            id: String(m.id),
            backendId: m.id,
            role: m.role as "user" | "assistant",
            content: m.content,
          }));
        return {
          id: `restored-${i}`,
          modelId,
          messages: panelMessages,
          showSettings: false,
          temperature: 0.7,
          maxTokens: 2048,
          topP: 0.95,
        };
      });
      setPanels(newPanels);
      setActiveTab("chat");
    } catch {
      // silently fail
    }
  };

  const sendMessage = useCallback(async () => {
    if (!prompt.trim() || sending) return;
    const userMsg = prompt.trim();
    setPrompt("");
    setSending(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userMsgId = `u${Date.now()}`;
    const streamingIds = panels.map((p) => ({ panelId: p.id, msgId: `a${Date.now()}-${p.id}` }));
    const panelSnapshot = [...panels];

    setPanels((ps) =>
      ps.map((p) => {
        const sid = streamingIds.find((s) => s.panelId === p.id)!;
        return {
          ...p,
          messages: [
            ...p.messages,
            { id: userMsgId, role: "user" as const, content: userMsg },
            { id: sid.msgId, role: "assistant" as const, content: "", isStreaming: true },
          ],
        };
      })
    );

    let activeSessionId = sessionId;
    if (backendLive && !activeSessionId) {
      try {
        const s = await createSession(sessionName, panelSnapshot.map((p) => p.modelId));
        setSessionId(s.id);
        activeSessionId = s.id;
      } catch {
        // continue without session persistence
      }
    }

    let completedCount = 0;

    panelSnapshot.forEach((panel) => {
      const { msgId } = streamingIds.find((s) => s.panelId === panel.id)!;
      const historyMessages = panel.messages.map((m) => ({ role: m.role, content: m.content }));

      if (backendLive) {
        streamChat({
          sessionId: activeSessionId ?? undefined,
          modelId: panel.modelId,
          messages: [...historyMessages, { role: "user", content: userMsg }],
          temperature: panel.temperature,
          maxTokens: panel.maxTokens,
          topP: panel.topP,
          signal: controller.signal,
          onDelta: (delta) => {
            setPanels((ps) =>
              ps.map((p) =>
                p.id === panel.id
                  ? { ...p, messages: p.messages.map((m) => m.id === msgId ? { ...m, content: m.content + delta } : m) }
                  : p
              )
            );
          },
          onDone: (meta) => {
            setPanels((ps) =>
              ps.map((p) =>
                p.id === panel.id
                  ? {
                      ...p,
                      messages: p.messages.map((m) =>
                        m.id === msgId
                          ? { ...m, isStreaming: false, latency: meta.latency_ms, tokens: meta.input_tokens + meta.output_tokens, cost: (meta.input_tokens + meta.output_tokens) * 0.000015 }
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
      } else {
        const fullResponse = getRandomResponse();
        const latency = 1400 + Math.random() * 500;
        let charIdx = 0;
        const interval = setInterval(() => {
          if (controller.signal.aborted) { clearInterval(interval); return; }
          charIdx += Math.floor(Math.random() * 5) + 2;
          const current = fullResponse.slice(0, charIdx);
          setPanels((ps) =>
            ps.map((p) =>
              p.id === panel.id
                ? { ...p, messages: p.messages.map((m) => m.id === msgId ? { ...m, content: current } : m) }
                : p
            )
          );
          if (charIdx >= fullResponse.length) {
            clearInterval(interval);
            setPanels((ps) =>
              ps.map((p) =>
                p.id === panel.id
                  ? {
                      ...p,
                      messages: p.messages.map((m) =>
                        m.id === msgId
                          ? { ...m, content: fullResponse, isStreaming: false, latency: Math.round(latency), tokens: Math.round(fullResponse.length / 4), cost: parseFloat(((fullResponse.length / 4) * 0.000015).toFixed(6)) }
                          : m
                      ),
                    }
                  : p
              )
            );
            completedCount++;
            if (completedCount === panelSnapshot.length) setSending(false);
          }
        }, 28);
      }
    });
  }, [prompt, sending, panels, backendLive, sessionId, sessionName]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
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
            Add Model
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
          {[
            { icon: Share2, label: "Share" },
            { icon: Download, label: "Export" },
            { icon: MoreHorizontal, label: "More" },
          ].map((btn) => (
            <button
              key={btn.label}
              className="glass rounded-xl p-2 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.2)] text-white/40 hover:text-white/70 transition-all duration-200"
              title={btn.label}
            >
              <btn.icon size={13} />
            </button>
          ))}
        </div>
      </div>

      {/* Panels */}
      <div className="flex-1 flex gap-3 p-4 overflow-hidden min-h-0">
        {/* Chat panels */}
        <div className="flex flex-1 gap-3 min-w-0">
          {panels.map((panel) => (
            <PlaygroundPanel
              key={panel.id}
              panel={panel}
              onUpdate={(u) => updatePanel(panel.id, u)}
              onRemove={() => removePanel(panel.id)}
              canRemove={panels.length > 1}
              liveModels={liveModels}
              backendLive={backendLive}
            />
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
                    onClick={() => loadPastSession(s)}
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

          {/* Textarea */}
          <div className="flex items-end gap-3 px-4 py-3">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={2}
              placeholder="Enter your prompt... (Shift+Enter for new line)"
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
                disabled={!prompt.trim()}
                className={cn(
                  "glass-md rounded-xl p-3 border transition-all duration-200 flex items-center justify-center",
                  prompt.trim()
                    ? "border-[rgba(255,255,255,0.25)] hover:bg-white/15 hover:border-white/40 text-white"
                    : "border-[rgba(255,255,255,0.08)] text-white/25"
                )}
              >
                <Send size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
