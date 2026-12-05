"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState, useMemo, useEffect } from "react";
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronRight,
  Zap,
  Eye,
  Wrench,
  ArrowRight,
} from "lucide-react";
import { InfoTip } from "@/components/ui/Tooltip";
import { MODELS as MOCK_MODELS, PROVIDERS } from "@/lib/mock-data";
import Link from "next/link";
import { getCatalogueModels, type CatalogueModel } from "@/lib/api-client";
import { cn } from "@/lib/utils";

// Normalise API model into the shape the rest of this component expects
type Model = (typeof MOCK_MODELS)[0];

function apiToModel(m: CatalogueModel): Model {
  return {
    id: m.model_id,
    provider: m.provider_slug,
    name: m.display_name,
    contextLength: m.context_length ?? 0,
    outputTokens: m.max_output_tokens ?? 0,
    costIn: m.cost_input_per_1k,
    costOut: m.cost_output_per_1k,
    tags: m.tags,
    modality: m.modality,
    streamingSupport: m.supports_streaming,
    functionCalling: m.supports_function_calling,
    trainingCutoff: m.training_cutoff ?? "—",
    mmlu: (m.benchmarks as Record<string, number>)?.mmlu ?? 0,
  };
}

const TAG_COLORS: Record<string, string> = {
  featured:
    "border-[rgba(255,255,255,0.25)] text-white/80",
  free: "border-[rgba(255,255,255,0.18)] text-white/70",
  new: "border-[rgba(255,255,255,0.2)] text-white/75",
  "open-source": "border-[rgba(255,255,255,0.1)] text-white/50",
  fast: "border-[rgba(255,255,255,0.15)] text-white/60",
  local: "border-[rgba(255,255,255,0.12)] text-white/50",
  vision: "border-[rgba(255,255,255,0.15)] text-white/60",
  tools: "border-[rgba(255,255,255,0.1)] text-white/50",
  reasoning: "border-[rgba(255,255,255,0.18)] text-white/70",
};

function formatCtx(n: number) {
  return n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(0)}M`
    : n >= 1000
    ? `${(n / 1000).toFixed(0)}K`
    : String(n);
}

function ModelCard({
  m,
  onClick,
}: {
  m: Model;
  onClick: () => void;
}) {
  const provider = PROVIDERS.find((p) => p.id === m.provider);
  return (
    <div
      onClick={onClick}
      className="catalogue-card glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] hover:bg-[rgba(255,255,255,0.06)] transition-all duration-300 group animate-slide-up flex flex-col gap-3"
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="glass rounded-md px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-white/40 border border-[rgba(255,255,255,0.07)] uppercase">
              {provider?.icon}
            </span>
            {m.tags.includes("featured") && (
              <span className="text-[9px] font-bold tracking-widest uppercase text-white/70">
                ★ Featured
              </span>
            )}
          </div>
          <h3 className="text-[13px] font-bold text-white/90 tracking-wide">
            {m.name}
          </h3>
        </div>
        <ChevronRight
          size={14}
          className="text-white/20 group-hover:text-white/60 group-hover:translate-x-0.5 transition-all duration-200 mt-0.5"
        />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Context", value: formatCtx(m.contextLength), tip: "Maximum tokens the model can process in a single request (input + output combined)." },
          {
            label: "Cost/1K in",
            value: m.costIn === 0 ? "Free" : `$${m.costIn.toFixed(3)}`,
            tip: "Price in USD per 1,000 input tokens sent to the model.",
          },
          { label: "MMLU", value: `${m.mmlu}%` },
        ].map((stat) => (
          <div
            key={stat.label}
            className="glass rounded-xl px-2.5 py-2 border border-[rgba(255,255,255,0.06)] text-center"
          >
            <div className="text-[12px] font-bold text-white/80">
              {stat.value}
            </div>
            <div className="flex items-center justify-center gap-1 text-[9px] text-white/30 font-medium tracking-wide mt-0.5">
              {stat.label}
              {"tip" in stat && stat.tip && <InfoTip tip={stat.tip} />}
            </div>
          </div>
        ))}
      </div>

      {/* Capabilities */}
      <div className="flex items-center gap-2">
        {m.streamingSupport && (
          <span title="Streaming" className="text-white/40 hover:text-white/70">
            <Zap size={12} />
          </span>
        )}
        {m.modality.includes("vision") && (
          <span title="Vision" className="text-white/40 hover:text-white/70">
            <Eye size={12} />
          </span>
        )}
        {m.functionCalling && (
          <span
            title="Function Calling"
            className="text-white/40 hover:text-white/70"
          >
            <Wrench size={12} />
          </span>
        )}
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-1.5">
        {m.tags.map((tag) => (
          <span
            key={tag}
            className={cn(
              "text-[9px] font-semibold tracking-widest uppercase px-2 py-0.5 rounded-md border glass",
              TAG_COLORS[tag] || "border-[rgba(255,255,255,0.1)] text-white/40"
            )}
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

function ModelDetail({
  m,
  onClose,
}: {
  m: Model;
  onClose: () => void;
}) {
  const provider = PROVIDERS.find((p) => p.id === m.provider);
  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-end">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full md:w-[440px] h-full glass-heavy border-l border-[rgba(255,255,255,0.1)] animate-slide-in-right flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[rgba(255,255,255,0.07)]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="glass rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white/50 border border-[rgba(255,255,255,0.1)] uppercase tracking-widest">
                {provider?.icon}
              </span>
              <span className="text-[11px] text-white/40">{provider?.name}</span>
            </div>
            <h2 className="text-[16px] font-bold text-white">{m.name}</h2>
          </div>
          <button
            onClick={onClose}
            className="glass rounded-xl p-2 hover:bg-white/10 border border-[rgba(255,255,255,0.08)] transition-all"
          >
            <X size={14} className="text-white/60" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Specs */}
          <div className="glass rounded-2xl p-4 border border-[rgba(255,255,255,0.07)] space-y-3">
            <div className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-3">
              Specifications
            </div>
            {[
              { label: "Context Length", value: formatCtx(m.contextLength) },
              { label: "Max Output Tokens", value: formatCtx(m.outputTokens) },
              {
                label: "Input Cost (per 1K)",
                value: m.costIn === 0 ? "Free" : `$${m.costIn.toFixed(4)}`,
              },
              {
                label: "Output Cost (per 1K)",
                value: m.costOut === 0 ? "Free" : `$${m.costOut.toFixed(4)}`,
              },
              { label: "Training Cutoff", value: m.trainingCutoff },
              { label: "Modality", value: m.modality },
              {
                label: "Streaming",
                value: m.streamingSupport ? "Yes" : "No",
              },
              {
                label: "Function Calling",
                value: m.functionCalling ? "Yes" : "No",
              },
            ].map((s) => (
              <div key={s.label} className="flex justify-between items-center">
                <span className="text-[11px] text-white/40">{s.label}</span>
                <span className="text-[11px] font-semibold text-white/70 font-mono">
                  {s.value}
                </span>
              </div>
            ))}
          </div>

          {/* Benchmarks */}
          <div className="glass rounded-2xl p-4 border border-[rgba(255,255,255,0.07)]">
            <div className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-4">
              Benchmark Scores
            </div>
            {[
              { name: "MMLU", score: m.mmlu },
              { name: "HumanEval", score: Math.round(m.mmlu * 0.88) },
              { name: "GSM8K", score: Math.round(m.mmlu * 0.92) },
              { name: "HellaSwag", score: Math.round(m.mmlu * 0.96) },
            ].map((b) => (
              <div key={b.name} className="mb-3">
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-white/45">{b.name}</span>
                  <span className="text-white/70 font-semibold font-mono">
                    {b.score}%
                  </span>
                </div>
                <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-white/50 rounded-full transition-all duration-700"
                    style={{ width: `${b.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Tags */}
          <div>
            <div className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-3">
              Tags
            </div>
            <div className="flex flex-wrap gap-2">
              {m.tags.map((tag) => (
                <span
                  key={tag}
                  className={cn(
                    "text-[10px] font-semibold tracking-widest uppercase px-2.5 py-1 rounded-lg border glass",
                    TAG_COLORS[tag] ||
                      "border-[rgba(255,255,255,0.1)] text-white/40"
                  )}
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[rgba(255,255,255,0.07)]">
          <Link href={`/playground?provider=${encodeURIComponent(m.provider)}&model=${encodeURIComponent(m.id)}`} className="w-full glass-md rounded-xl py-3 text-[12px] font-semibold text-white border border-[rgba(255,255,255,0.18)] hover:bg-white/10 hover:border-white/30 transition-all duration-200 flex items-center justify-center gap-2">
            Add to Playground <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CataloguePage() {
  return <Suspense><CatalogueContents /></Suspense>;
}

function CatalogueContents() {
  const query = useSearchParams().get("q") ?? "";
  const [models, setModels] = useState<Model[]>([]);
  const [status, setStatus] = useState("Loading models…");
  const [search, setSearch] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);
  const [showFree, setShowFree] = useState(false);
  const [selected, setSelected] = useState<Model | null>(null);

  useEffect(() => {setSearch(query);setSelectedProvider(null);setShowFree(false);},[query]);
  useEffect(() => {
    getCatalogueModels()
      .then((data) => { setModels(data.map(apiToModel)); setStatus(data.length ? "No matching models" : "Connect a provider to view available models"); })
      .catch(() => { setStatus("Model catalogue unavailable"); });
  }, []);

  const filtered = useMemo(() => {
    return models.filter((m) => {
      if (search && ![m.name,m.id,m.provider].join(" ").toLowerCase().includes(search.toLowerCase()))
        return false;
      if (selectedProvider && m.provider !== selectedProvider) return false;
      if (showFree && (m.costIn !== 0 || m.costOut !== 0)) return false;
      return true;
    });
  }, [models, search, selectedProvider, showFree]);

  return (
    <div className="flex flex-col md:flex-row h-[calc(100vh-56px)] animate-fade-in">
      {/* Left filter panel */}
      <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-[rgba(255,255,255,0.06)] px-4 py-4 md:py-6 space-y-4 md:space-y-6 overflow-x-auto md:overflow-y-auto flex-shrink-0">
        <div className="flex md:flex-col gap-2 md:gap-0 md:space-y-6">
        <div>
          <div className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-3">
            Provider
          </div>
          <div className="space-y-1">
            <button
              onClick={() => setSelectedProvider(null)}
              className={cn(
                "w-full text-left px-3 py-2 rounded-xl text-[11px] font-medium transition-all duration-200",
                !selectedProvider
                  ? "glass-md text-white border border-[rgba(255,255,255,0.12)]"
                  : "text-white/40 hover:text-white/70 hover:bg-[rgba(255,255,255,0.04)]"
              )}
            >
              All Providers
              <span className="float-right text-white/30">
                {models.length}
              </span>
            </button>
            {[...PROVIDERS, {id:"ollama-cloud",name:"Ollama Cloud"}].map((p) => {
              const count = models.filter((m) => m.provider === p.id).length;
              return (
                <button
                  key={p.id}
                  onClick={() =>
                    setSelectedProvider(
                      selectedProvider === p.id ? null : p.id
                    )
                  }
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-xl text-[11px] font-medium transition-all duration-200",
                    selectedProvider === p.id
                      ? "glass-md text-white border border-[rgba(255,255,255,0.12)]"
                      : "text-white/40 hover:text-white/70 hover:bg-[rgba(255,255,255,0.04)]"
                  )}
                >
                  {p.name}
                  <span className="float-right text-white/30">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-3">
            Filters
          </div>
          <button
            onClick={() => setShowFree(!showFree)}
            className={cn(
              "w-full text-left px-3 py-2 rounded-xl text-[11px] font-medium transition-all duration-200 flex items-center gap-2",
              showFree
                ? "glass-md text-white border border-[rgba(255,255,255,0.12)]"
                : "text-white/40 hover:text-white/70 hover:bg-[rgba(255,255,255,0.04)]"
            )}
          >
            <div
              className={cn(
                "w-3.5 h-3.5 rounded border flex items-center justify-center transition-all duration-200",
                showFree
                  ? "bg-white/80 border-white/80"
                  : "border-white/20"
              )}
            >
              {showFree && (
                <svg
                  viewBox="0 0 8 8"
                  className="w-2 h-2 fill-black"
                >
                  <path d="M1 4l2 2 4-4" stroke="black" strokeWidth="1.5" fill="none" />
                </svg>
              )}
            </div>
            Free / Local only
          </button>
        </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Search bar */}
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)] flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2 glass rounded-xl px-3.5 py-2.5 border border-[rgba(255,255,255,0.1)] focus-within:border-[rgba(255,255,255,0.22)] transition-all duration-200">
            <Search size={13} className="text-white/30" />
            <input
              className="flex-1 bg-transparent text-[12px] text-white/80 placeholder-white/25 outline-none font-medium"
              placeholder="Search models..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X size={12} className="text-white/30 hover:text-white/60" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 glass rounded-xl px-3.5 py-2.5 border border-[rgba(255,255,255,0.08)]">
            <SlidersHorizontal size={13} className="text-white/40" />
            <span className="text-[11px] text-white/40 font-medium">
              {filtered.length} models
            </span>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.length === 0 && <p role="status">{status}{!models.length && <a href="/providers" className="block underline mt-3">Connect a provider</a>}</p>}
            {filtered.map((m) => (
              <ModelCard key={m.provider + "/" + m.id} m={m} onClick={() => setSelected(m)} />
            ))}
          </div>
        </div>
      </div>

      {/* Detail drawer */}
      {selected && (
        <ModelDetail m={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
