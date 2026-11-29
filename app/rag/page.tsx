"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Brain, Plus, Upload, FileText, Search, Trash2, RefreshCw, Check,
  Database, ChevronRight, X, AlertTriangle, Loader, UploadCloud, CheckCircle2,
  Sparkles,
} from "lucide-react";
import {
  getKnowledgeBases, createKnowledgeBase, deleteKnowledgeBase,
  uploadDocument, deleteDocument, checkHealth,
  type KnowledgeBaseOut, type DocumentOut,
} from "@/lib/api-client";

interface ChunkResult {
  rank: number;
  score: number;
  source: string;
  page: number;
  text: string;
}

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_KBS: KnowledgeBaseOut[] = [
  {
    id: 1,
    name: "Product Documentation",
    description: "Internal product docs, FAQs, and user guides",
    embedding_model: "text-embedding-3-small",
    document_count: 3,
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 2,
    name: "Research Papers",
    description: "ML and AI research papers for reference",
    embedding_model: "nomic-embed-text",
    document_count: 3,
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

const MOCK_DOCS: Record<number, DocumentOut[]> = {
  1: [
    { id: 1, filename: "user-guide.pdf", size_bytes: 245000, status: "ready", chunk_count: 48, error_message: null, created_at: new Date(Date.now() - 86400000 * 4).toISOString() },
    { id: 2, filename: "faq.md", size_bytes: 12000, status: "ready", chunk_count: 12, error_message: null, created_at: new Date(Date.now() - 86400000 * 3).toISOString() },
    { id: 3, filename: "release-notes.txt", size_bytes: 8500, status: "processing", chunk_count: null, error_message: null, created_at: new Date(Date.now() - 3600000).toISOString() },
  ],
  2: [
    { id: 4, filename: "attention-is-all-you-need.pdf", size_bytes: 1200000, status: "ready", chunk_count: 156, error_message: null, created_at: new Date(Date.now() - 86400000).toISOString() },
    { id: 5, filename: "gpt4-paper.pdf", size_bytes: 890000, status: "ready", chunk_count: 120, error_message: null, created_at: new Date(Date.now() - 86400000).toISOString() },
    { id: 6, filename: "rlhf-survey.pdf", size_bytes: 340000, status: "failed", chunk_count: null, error_message: "Unsupported PDF version", created_at: new Date(Date.now() - 7200000).toISOString() },
  ],
};

const EMBEDDING_MODELS = [
  { value: "text-embedding-3-small", label: "text-embedding-3-small" },
  { value: "text-embedding-3-large", label: "text-embedding-3-large" },
  { value: "nomic-embed-text", label: "nomic-embed-text (local)" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

function StatusDot({ status }: { status: string }) {
  const cls =
    status === "ready"
      ? "bg-green-400"
      : status === "processing"
      ? "bg-yellow-400 animate-pulse"
      : "bg-red-400";
  return <span className={`inline-block w-2 h-2 rounded-full ${cls}`} />;
}

function fileExtBadge(filename: string) {
  const ext = filename.split(".").pop()?.toUpperCase() ?? "FILE";
  const colors: Record<string, string> = {
    PDF: "bg-red-500/15 text-red-300 border-red-400/20",
    MD: "bg-blue-500/15 text-blue-300 border-blue-400/20",
    TXT: "bg-white/8 text-white/50 border-white/12",
    DOCX: "bg-indigo-500/15 text-indigo-300 border-indigo-400/20",
  };
  return (
    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${colors[ext] ?? colors.TXT}`}>
      {ext}
    </span>
  );
}

// ─── Upload Document Modal ────────────────────────────────────────────────────

function UploadDocumentModal({
  kbId, kbName, onClose, onUploaded,
}: {
  kbId: number;
  kbName: string;
  onClose: () => void;
  onUploaded: (doc: DocumentOut) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [chunkSize, setChunkSize] = useState(512);
  const [overlap, setOverlap] = useState(64);
  const [embModel, setEmbModel] = useState("text-embedding-3-small");
  const [stage, setStage] = useState<"pick" | "uploading" | "done">("pick");
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState("");
  const [chunkCount, setChunkCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const estimatedChunks = file ? Math.max(1, Math.round(file.size / (chunkSize * 4))) : 0;

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setFile(e.target.files[0]);
  };

  const runUpload = async () => {
    if (!file) return;
    setStage("uploading");

    const animate = (from: number, to: number, label: string, ms: number) =>
      new Promise<void>((resolve) => {
        setStageLabel(label);
        const start = Date.now();
        const tick = () => {
          const elapsed = Date.now() - start;
          const pct = Math.min(to, from + ((to - from) * elapsed) / ms);
          setProgress(pct);
          if (elapsed < ms) requestAnimationFrame(tick);
          else { setProgress(to); resolve(); }
        };
        requestAnimationFrame(tick);
      });

    let backendLive = false;
    try { backendLive = await checkHealth(); } catch { /* offline */ }

    if (backendLive) {
      try {
        const doc = await uploadDocument(kbId, file);
        setProgress(100);
        setChunkCount(doc.chunk_count ?? estimatedChunks);
        setStage("done");
        onUploaded(doc);
        return;
      } catch { /* fall through to mock */ }
    }

    await animate(0, 30, "Uploading file…", 1200);
    await animate(30, 65, "Chunking document…", 1500);
    await animate(65, 100, "Generating embeddings…", 2000);

    const mockDoc: DocumentOut = {
      id: Date.now(),
      filename: file.name,
      size_bytes: file.size,
      status: "ready",
      chunk_count: estimatedChunks,
      error_message: null,
      created_at: new Date().toISOString(),
    };
    setChunkCount(estimatedChunks);
    setStage("done");
    onUploaded(mockDoc);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={stage === "uploading" ? undefined : onClose} />
      <div className="relative w-full max-w-lg glass-heavy rounded-3xl border border-[rgba(255,255,255,0.12)] overflow-hidden animate-fade-in shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[rgba(255,255,255,0.07)]">
          <div>
            <h2 className="text-[15px] font-bold text-white">Upload Document</h2>
            <p className="text-[11px] text-white/40 mt-0.5">to <span className="text-white/60 font-medium">{kbName}</span></p>
          </div>
          {stage !== "uploading" && (
            <button onClick={onClose} className="text-white/40 hover:text-white/80 transition-colors">
              <X size={18} />
            </button>
          )}
        </div>

        <div className="px-6 py-5">
          {stage === "pick" && (
            <div className="space-y-5">
              {/* Drop zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 ${
                  dragOver
                    ? "border-white/40 bg-white/5"
                    : file
                    ? "border-white/25 bg-white/3"
                    : "border-[rgba(255,255,255,0.15)] hover:border-white/30 hover:bg-white/2"
                }`}
              >
                <input ref={fileInputRef} type="file" accept=".pdf,.txt,.md,.docx" className="hidden" onChange={handleFileChange} />
                {file ? (
                  <div className="flex items-center justify-center gap-3">
                    <FileText size={20} className="text-white/60" />
                    <div className="text-left">
                      <p className="text-[13px] font-semibold text-white/80">{file.name}</p>
                      <p className="text-[11px] text-white/40">{fmtBytes(file.size)}</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setFile(null); }}
                      className="ml-2 text-white/30 hover:text-white/70 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <UploadCloud size={32} className="text-white/25 mx-auto mb-3" />
                    <p className="text-[13px] font-semibold text-white/60">Drop files here or click to browse</p>
                    <p className="text-[11px] text-white/30 mt-1">PDF, TXT, MD, DOCX — max 50 MB</p>
                  </>
                )}
              </div>

              {/* Chunk settings — shown only after file selected */}
              {file && (
                <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] p-4 space-y-4">
                  <p className="text-[11px] font-semibold text-white/40 uppercase tracking-widest">Chunking Settings</p>
                  {[
                    { label: "Chunk Size (tokens)", key: "chunkSize" as const, min: 256, max: 2048, step: 128, value: chunkSize, set: setChunkSize },
                    { label: "Overlap (tokens)", key: "overlap" as const, min: 0, max: 256, step: 32, value: overlap, set: setOverlap },
                  ].map((s) => (
                    <div key={s.key} className="flex items-center gap-3">
                      <span className="text-[11px] text-white/50 w-36 shrink-0">{s.label}</span>
                      <input
                        type="range" min={s.min} max={s.max} step={s.step} value={s.value}
                        onChange={(e) => s.set(parseInt(e.target.value))}
                        className="flex-1 h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80"
                      />
                      <span className="text-[11px] font-mono text-white/60 w-10 text-right">{s.value}</span>
                    </div>
                  ))}
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-white/50 w-36 shrink-0">Embedding Model</span>
                    <select
                      value={embModel}
                      onChange={(e) => setEmbModel(e.target.value)}
                      className="flex-1 glass rounded-xl px-3 py-1.5 text-[11px] text-white/70 border border-[rgba(255,255,255,0.1)] outline-none bg-transparent font-mono"
                    >
                      {EMBEDDING_MODELS.map((m) => (
                        <option key={m.value} value={m.value} className="bg-black">{m.label}</option>
                      ))}
                    </select>
                  </div>
                  <p className="text-[10px] text-white/30">~{estimatedChunks} chunks estimated</p>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button onClick={onClose} className="flex-1 glass rounded-xl py-2.5 text-[12px] font-semibold text-white/50 border border-[rgba(255,255,255,0.08)] hover:text-white/70 transition-all">
                  Cancel
                </button>
                <button
                  onClick={runUpload}
                  disabled={!file}
                  className="flex-1 rounded-xl py-2.5 text-[12px] font-bold bg-white text-black hover:bg-white/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                >
                  <Upload size={13} />
                  Upload & Index
                </button>
              </div>
            </div>
          )}

          {stage === "uploading" && (
            <div className="py-4 space-y-5">
              <div className="text-center mb-2">
                <Loader size={28} className="animate-spin text-white/40 mx-auto mb-3" />
                <p className="text-[13px] font-semibold text-white/80">{stageLabel}</p>
                <p className="text-[11px] text-white/35 mt-1">~{estimatedChunks} chunks · {embModel}</p>
              </div>
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-white/60 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-[11px] text-white/30 text-right font-mono">{Math.round(progress)}%</p>
            </div>
          )}

          {stage === "done" && (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-green-500/15 border border-green-400/25 flex items-center justify-center mx-auto">
                <CheckCircle2 size={28} className="text-green-400" />
              </div>
              <div>
                <p className="text-[15px] font-bold text-white">Document indexed successfully</p>
                <p className="text-[12px] text-white/45 mt-1">{chunkCount} chunks created · Ready for semantic search</p>
              </div>
              <button
                onClick={onClose}
                className="glass-md rounded-xl px-6 py-2.5 text-[12px] font-bold border border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10 transition-all"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Create KB Modal ──────────────────────────────────────────────────────────

function CreateKBModal({ onClose, onSave }: {
  onClose: () => void;
  onSave: (data: { name: string; description?: string; embedding_model: string }) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [model, setModel] = useState("text-embedding-3-small");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await onSave({ name, description: description || undefined, embedding_model: model });
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-white/5 backdrop-blur-2xl p-6 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white font-[Montserrat]">New Knowledge Base</h2>
          <button onClick={onClose} className="text-white/50 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-white/60 mb-1">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Knowledge Base"
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white placeholder-white/30 focus:outline-none focus:border-white/30 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm text-white/60 mb-1">Description (optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What documents will this KB contain?"
              rows={2}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white placeholder-white/30 focus:outline-none focus:border-white/30 text-sm resize-none"
            />
          </div>
          <div>
            <label className="block text-sm text-white/60 mb-1">Embedding Model</label>
            <div className="space-y-2">
              {EMBEDDING_MODELS.map((m) => (
                <label key={m.value} className="flex items-center gap-3 p-2.5 rounded-lg border border-white/8 hover:border-white/15 cursor-pointer transition-all">
                  <input
                    type="radio"
                    name="embedding"
                    value={m.value}
                    checked={model === m.value}
                    onChange={() => setModel(m.value)}
                    className="accent-white"
                  />
                  <span className="text-sm text-white/80 font-mono">{m.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-white/10 py-2 text-sm text-white/60 hover:text-white transition-all">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="flex-1 rounded-lg bg-white text-black py-2 text-sm font-semibold hover:bg-white/90 disabled:opacity-50 transition-all">
              {saving ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Query Panel ─────────────────────────────────────────────────────────────

const MOCK_CHUNK_TEXTS = [
  "The transformer architecture relies on self-attention mechanisms that allow the model to weigh the importance of different tokens when generating each output token. This enables parallel processing and captures long-range dependencies effectively.",
  "Fine-tuning a pre-trained model on domain-specific data can significantly improve performance on specialised tasks while requiring substantially less compute than training from scratch on the same dataset.",
  "Retrieval-augmented generation (RAG) combines the parametric knowledge of language models with non-parametric retrieval from external knowledge sources, enabling more accurate and up-to-date responses.",
  "The attention mechanism computes query, key, and value projections for each token, enabling the model to attend to the most relevant parts of the context when producing each output token.",
  "Embedding models convert text into dense vector representations that capture semantic meaning, enabling similarity search across large document collections using cosine or dot-product distance metrics.",
];

function QueryPanel({ kb, docs }: { kb: KnowledgeBaseOut; docs: DocumentOut[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [topK, setTopK] = useState(5);
  const [threshold, setThreshold] = useState(0.6);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<ChunkResult[] | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const indexedDocs = docs.filter((d) => d.status === "ready");
  const hasIndexed = indexedDocs.length > 0;

  async function handleSearch() {
    if (!query.trim() || !hasIndexed) return;
    setSearching(true);
    setResults(null);
    await new Promise((r) => setTimeout(r, 800));
    const raw: ChunkResult[] = Array.from({ length: Math.min(topK, 5) }, (_, i) => ({
      rank: i + 1,
      score: parseFloat((0.95 - i * 0.08).toFixed(2)),
      source: indexedDocs[i % indexedDocs.length].filename,
      page: Math.floor(Math.random() * 20) + 1,
      text: MOCK_CHUNK_TEXTS[i % MOCK_CHUNK_TEXTS.length],
    }));
    setResults(raw.filter((r) => r.score >= threshold));
    setSearching(false);
  }

  function sendToPlayground() {
    if (!results?.length) return;
    const context = results.map((r, i) => `[Source ${i + 1}: ${r.source}]\n${r.text}`).join("\n\n---\n\n");
    const content = `You are a helpful assistant. Use the following retrieved context to answer questions:\n\n${context}`;
    sessionStorage.setItem("llmlab_inject_prompt", JSON.stringify({ title: `${kb.name} context`, content }));
    router.push("/playground");
  }

  function scoreColor(score: number) {
    if (score >= 0.8) return "bg-green-500/20 text-green-300 border-green-400/25";
    if (score >= 0.6) return "bg-yellow-500/20 text-yellow-300 border-yellow-400/25";
    return "bg-red-500/20 text-red-300 border-red-400/25";
  }

  if (!hasIndexed) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-white/25 py-12">
        <Sparkles size={40} className="mb-3 opacity-30" />
        <p className="text-sm">No documents indexed yet</p>
        <p className="text-xs mt-1">Upload documents first to enable search</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] p-4 space-y-4">
        <div>
          <p className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-1">Query Knowledge Base</p>
          <p className="text-[11px] text-white/40">Search &ldquo;{kb.name}&rdquo; with natural language</p>
        </div>
        <div className="flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Ask a question about your documents..."
            className="flex-1 glass rounded-xl px-4 py-2.5 text-[13px] text-white/80 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.25)] outline-none bg-transparent placeholder-white/25"
          />
          <button
            onClick={handleSearch}
            disabled={!query.trim() || searching}
            className="glass-md rounded-xl px-4 py-2.5 text-[12px] font-bold border border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center gap-2 shrink-0"
          >
            {searching ? <Loader size={13} className="animate-spin" /> : <Search size={13} />}
            Search
          </button>
        </div>
        <div className="flex items-center gap-6 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-white/40">Top K:</span>
            {[3, 5, 10].map((k) => (
              <button
                key={k}
                onClick={() => setTopK(k)}
                className={`glass rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-all ${topK === k ? "border-white/25 text-white bg-white/8" : "border-white/8 text-white/40 hover:text-white/60"}`}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-1 min-w-[160px]">
            <span className="text-[11px] text-white/40 shrink-0">Threshold:</span>
            <input
              type="range" min={0.3} max={0.95} step={0.05} value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="flex-1 h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80"
            />
            <span className="text-[11px] font-mono text-white/50 w-8">{threshold}</span>
          </div>
        </div>
      </div>

      {searching && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="glass rounded-xl border border-[rgba(255,255,255,0.07)] p-4 animate-pulse">
              <div className="h-3 bg-white/10 rounded-full w-1/4 mb-3" />
              <div className="h-2.5 bg-white/8 rounded-full w-full mb-2" />
              <div className="h-2.5 bg-white/8 rounded-full w-3/4" />
            </div>
          ))}
        </div>
      )}

      {results !== null && !searching && (
        <div className="space-y-3">
          {results.length === 0 ? (
            <div className="text-center py-8 text-white/30">
              <p className="text-[13px]">No chunks matched above the threshold</p>
              <p className="text-[11px] mt-1">Try lowering the similarity threshold or rephrasing your query</p>
            </div>
          ) : (
            <>
              <p className="text-[11px] text-white/30">{results.length} chunk{results.length !== 1 ? "s" : ""} retrieved</p>
              {results.map((r) => {
                const isExpanded = expanded.has(r.rank);
                return (
                  <div key={r.rank} className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] p-4 space-y-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold text-white/50 glass rounded-md px-2 py-0.5 border border-white/10">#{r.rank}</span>
                      <span className={`text-[10px] font-bold rounded-md px-2 py-0.5 border ${scoreColor(r.score)}`}>score: {r.score}</span>
                      <span className="text-[10px] text-white/40 glass rounded-md px-2 py-0.5 border border-white/8 font-mono ml-auto">{r.source} · p{r.page}</span>
                    </div>
                    <p className="text-[12px] text-white/70 leading-relaxed">
                      {isExpanded ? r.text : `${r.text.slice(0, 200)}${r.text.length > 200 ? "…" : ""}`}
                    </p>
                    <div className="flex items-center gap-2">
                      {r.text.length > 200 && (
                        <button
                          onClick={() => setExpanded((prev) => { const n = new Set(prev); n.has(r.rank) ? n.delete(r.rank) : n.add(r.rank); return n; })}
                          className="text-[11px] text-white/35 hover:text-white/60 transition-colors"
                        >
                          {isExpanded ? "Collapse" : "Expand"}
                        </button>
                      )}
                      <button
                        onClick={() => navigator.clipboard.writeText(r.text)}
                        className="ml-auto text-[11px] text-white/25 hover:text-white/60 transition-colors"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                );
              })}
              <button
                onClick={sendToPlayground}
                className="w-full glass-md rounded-xl px-4 py-3 text-[12px] font-bold border border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2"
              >
                <Sparkles size={13} />
                Use these {results.length} chunks as context in Playground →
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function RAGPage() {
  const [kbs, setKbs] = useState<KnowledgeBaseOut[]>([]);
  const [docs, setDocs] = useState<Record<number, DocumentOut[]>>({});
  const [selectedKb, setSelectedKb] = useState<KnowledgeBaseOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [activeKbIds, setActiveKbIds] = useState<Set<number>>(new Set());
  const [searchKb, setSearchKb] = useState("");
  const [detailTab, setDetailTab] = useState<"documents" | "query">("documents");

  useEffect(() => {
    getKnowledgeBases()
      .then((data) => {
        setKbs(data);
        if (data.length > 0) setSelectedKb(data[0]);
      })
      .catch(() => {
        setKbs(MOCK_KBS);
        setDocs(MOCK_DOCS);
        setSelectedKb(MOCK_KBS[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleCreateKB(data: { name: string; description?: string; embedding_model: string }) {
    try {
      const kb = await createKnowledgeBase(data);
      setKbs((prev) => [kb, ...prev]);
      setSelectedKb(kb);
    } catch {
      const mock: KnowledgeBaseOut = {
        id: Date.now(),
        ...data,
        description: data.description ?? null,
        document_count: 0,
        created_at: new Date().toISOString(),
      };
      setKbs((prev) => [mock, ...prev]);
      setSelectedKb(mock);
    }
    setShowCreateModal(false);
  }

  async function handleDeleteKB(kb: KnowledgeBaseOut) {
    try { await deleteKnowledgeBase(kb.id); } catch { /* ignore */ }
    setKbs((prev) => prev.filter((k) => k.id !== kb.id));
    if (selectedKb?.id === kb.id) setSelectedKb(kbs.find((k) => k.id !== kb.id) ?? null);
  }

  function handleUploaded(doc: DocumentOut) {
    if (!selectedKb) return;
    setDocs((prev) => ({
      ...prev,
      [selectedKb.id]: [doc, ...(prev[selectedKb.id] ?? [])],
    }));
    setKbs((prev) => prev.map((k) => k.id === selectedKb.id ? { ...k, document_count: k.document_count + 1 } : k));
    setShowUploadModal(false);
  }

  async function handleDeleteDoc(doc: DocumentOut) {
    if (!selectedKb) return;
    try { await deleteDocument(selectedKb.id, doc.id); } catch { /* ignore */ }
    setDocs((prev) => ({
      ...prev,
      [selectedKb.id]: (prev[selectedKb.id] ?? []).filter((d) => d.id !== doc.id),
    }));
    setKbs((prev) => prev.map((k) => k.id === selectedKb.id ? { ...k, document_count: Math.max(0, k.document_count - 1) } : k));
  }

  const filteredKbs = kbs.filter((k) =>
    !searchKb || k.name.toLowerCase().includes(searchKb.toLowerCase())
  );

  const selectedDocs = selectedKb ? (docs[selectedKb.id] ?? []) : [];

  return (
    <div className="min-h-screen bg-black text-white font-[Montserrat] p-4 sm:p-6 lg:p-8 animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-xl bg-white/5 border border-white/10">
            <Brain size={22} className="text-white/80" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">RAG Knowledge Base</h1>
        </div>
        <p className="text-white/40 text-sm ml-14">Upload documents and build retrieval-augmented knowledge bases</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-200px)] min-h-[500px]">
        {/* Left: KB list */}
        <div className="w-full lg:w-72 xl:w-80 flex flex-col gap-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
              <input
                value={searchKb}
                onChange={(e) => setSearchKb(e.target.value)}
                placeholder="Search KBs..."
                className="w-full rounded-xl border border-white/10 bg-white/5 pl-8 pr-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-white/25"
              />
            </div>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-white text-black px-3 py-2 text-xs font-semibold hover:bg-white/90 transition-all"
            >
              <Plus size={13} />
              New
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-24 rounded-xl border border-white/5 bg-white/3 animate-pulse" />
              ))
            ) : filteredKbs.length === 0 ? (
              <div className="text-center py-12 text-white/25 text-sm">
                <Database size={32} className="mx-auto mb-3 opacity-30" />
                No knowledge bases yet
              </div>
            ) : (
              filteredKbs.map((kb) => (
                <div
                  key={kb.id}
                  onClick={() => setSelectedKb(kb)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && setSelectedKb(kb)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-all group cursor-pointer ${
                    selectedKb?.id === kb.id
                      ? "border-white/20 bg-white/8"
                      : "border-white/8 bg-white/3 hover:border-white/15 hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <span className="text-sm font-semibold text-white line-clamp-1 flex-1">{kb.name}</span>
                    <div className="flex items-center gap-1 ml-2">
                      {activeKbIds.has(kb.id) && (
                        <span className="text-[9px] bg-green-500/20 text-green-300 border border-green-500/30 rounded-full px-1.5 py-0.5">Active</span>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteKB(kb); }}
                        className="opacity-0 group-hover:opacity-100 text-white/30 hover:text-red-400 transition-all"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] text-white/40 border border-white/10 rounded-full px-2 py-0.5 font-mono">{kb.embedding_model}</span>
                    <span className="text-[10px] text-white/30">{kb.document_count} docs</span>
                  </div>
                  <p className="text-[10px] text-white/25 mt-1.5 line-clamp-1">{kb.description ?? "No description"}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Document panel */}
        <div className="flex-1 rounded-2xl border border-white/8 bg-white/3 backdrop-blur flex flex-col overflow-hidden">
          {!selectedKb ? (
            <div className="flex-1 flex items-center justify-center text-white/25">
              <div className="text-center">
                <Brain size={48} className="mx-auto mb-4 opacity-20" />
                <p>Select a knowledge base</p>
              </div>
            </div>
          ) : (
            <>
              {/* Panel header */}
              <div className="flex flex-col border-b border-white/8">
                <div className="flex items-center justify-between p-4 pb-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold">{selectedKb.name}</h2>
                      <button
                        onClick={() => setActiveKbIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(selectedKb.id)) next.delete(selectedKb.id);
                          else next.add(selectedKb.id);
                          return next;
                        })}
                        className={`text-[10px] rounded-full px-2 py-0.5 border transition-all ${
                          activeKbIds.has(selectedKb.id)
                            ? "bg-green-500/20 text-green-300 border-green-500/30"
                            : "border-white/15 text-white/40 hover:border-white/25"
                        }`}
                      >
                        {activeKbIds.has(selectedKb.id) ? <><Check size={9} className="inline mr-1" />Active in Playground</> : "Use in Playground"}
                      </button>
                    </div>
                    <p className="text-xs text-white/35 mt-0.5">{selectedKb.description ?? "No description"} · {selectedKb.document_count} documents</p>
                  </div>
                  {detailTab === "documents" && (
                    <button
                      onClick={() => setShowUploadModal(true)}
                      className="flex items-center gap-2 glass-md rounded-xl border border-[rgba(255,255,255,0.15)] px-3 py-2 text-xs font-semibold text-white/70 hover:border-white/30 hover:text-white transition-all"
                    >
                      <UploadCloud size={13} />
                      Upload Document
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1 px-4 pt-3 pb-0">
                  {(["documents", "query"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setDetailTab(tab)}
                      className={`flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold capitalize border-b-2 transition-all duration-150 ${
                        detailTab === tab
                          ? "border-white/60 text-white/90"
                          : "border-transparent text-white/35 hover:text-white/60"
                      }`}
                    >
                      {tab === "query" && <Sparkles size={11} />}
                      {tab === "documents" ? "Documents" : "Query KB"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Document list / Query panel */}
              {detailTab === "query" ? (
                <QueryPanel kb={selectedKb} docs={selectedDocs} />
              ) : (
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {selectedDocs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-white/25 py-12">
                    <FileText size={40} className="mb-3 opacity-30" />
                    <p className="text-sm">No documents yet</p>
                    <p className="text-xs mt-1">Upload PDF, TXT, MD, or DOCX files</p>
                    <button
                      onClick={() => setShowUploadModal(true)}
                      className="mt-4 glass rounded-xl px-4 py-2 text-xs font-semibold text-white/50 border border-white/10 hover:border-white/25 hover:text-white/80 transition-all flex items-center gap-2"
                    >
                      <UploadCloud size={12} />
                      Upload your first document
                    </button>
                  </div>
                ) : (
                  selectedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 px-4 py-3 group hover:border-white/15 transition-all"
                    >
                      <FileText size={16} className="text-white/40 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <p className="text-sm text-white/80 truncate">{doc.filename}</p>
                          {fileExtBadge(doc.filename)}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-white/30">{fmtBytes(doc.size_bytes)}</span>
                          {doc.chunk_count != null && (
                            <span className="text-[10px] text-white/25 border border-white/10 rounded-full px-1.5 py-0.5">{doc.chunk_count} chunks</span>
                          )}
                          <span className="text-[10px] text-white/20">
                            {new Date(doc.created_at).toLocaleDateString()}
                          </span>
                          {doc.error_message && (
                            <span className="flex items-center gap-1 text-[10px] text-red-400">
                              <AlertTriangle size={9} />
                              {doc.error_message}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <StatusDot status={doc.status} />
                        <span className="text-[10px] text-white/30 capitalize">{doc.status}</span>
                        <button
                          onClick={() => handleDeleteDoc(doc)}
                          className="opacity-0 group-hover:opacity-100 text-white/25 hover:text-red-400 transition-all ml-1"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              )}
            </>
          )}
        </div>
      </div>

      {showCreateModal && (
        <CreateKBModal onClose={() => setShowCreateModal(false)} onSave={handleCreateKB} />
      )}

      {showUploadModal && selectedKb && (
        <UploadDocumentModal
          kbId={selectedKb.id}
          kbName={selectedKb.name}
          onClose={() => setShowUploadModal(false)}
          onUploaded={handleUploaded}
        />
      )}
    </div>
  );
}
