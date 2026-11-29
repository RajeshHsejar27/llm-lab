"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  BookMarked, Plus, Search, Copy, Trash2, Play, Tag, Filter,
  ChevronDown, X, Check, Pencil, Clock, RotateCcw,
} from "lucide-react";
import { getPrompts, createPrompt, deletePrompt, type PromptOut } from "@/lib/api-client";

// ─── Mock data ────────────────────────────────────────────────────────────────

const MOCK_PROMPTS: PromptOut[] = [
  {
    id: 1,
    title: "Code Review",
    category: "Coding",
    body: "Review the following code for bugs, style issues, and potential improvements. Point out any security vulnerabilities, performance issues, or best-practice violations. Provide specific suggestions for improvement:\n\n{code}",
    tags: ["review", "quality"],
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 2,
    title: "Explain Like I'm 5",
    category: "Writing",
    body: "Explain the following concept in simple terms that a 5-year-old could understand. Use analogies, simple words, and avoid jargon:\n\n{concept}",
    tags: ["education", "simplify"],
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 3,
    title: "Debug Assistant",
    category: "Coding",
    body: "I'm encountering the following error. Please help me debug it step by step. Explain what's causing the issue and provide a fix:\n\nError: {error}\n\nCode:\n{code}",
    tags: ["debug", "error"],
    created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: 4,
    title: "Technical Writer",
    category: "Writing",
    body: "Write clear, concise technical documentation for the following. Include an overview, key concepts, usage examples, and any important caveats:\n\n{topic}",
    tags: ["docs", "technical"],
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 5,
    title: "Data Analyst",
    category: "Analysis",
    body: "Analyze the following dataset and provide insights. Identify trends, anomalies, correlations, and actionable recommendations:\n\n{data}",
    tags: ["data", "insights"],
    created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
  },
  {
    id: 6,
    title: "Creative Brainstorm",
    category: "Creative",
    body: "Generate 10 creative and unique ideas for the following topic. Think outside the box and consider unconventional approaches:\n\nTopic: {topic}",
    tags: ["ideas", "creative"],
    created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
  },
];

const CATEGORIES = ["All", "Coding", "Writing", "Analysis", "Creative", "System", "Other"];

const CATEGORY_COLORS: Record<string, string> = {
  Coding: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  Writing: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  Analysis: "bg-green-500/20 text-green-300 border-green-500/30",
  Creative: "bg-orange-500/20 text-orange-300 border-orange-500/30",
  System: "bg-red-500/20 text-red-300 border-red-500/30",
  Other: "bg-white/10 text-white/60 border-white/20",
};

// Enhancement L – version entry type
interface VersionEntry {
  content: string;
  savedAt: string;
}

// ─── Prompt Modal (with Enhancement L – History tab) ──────────────────────────

interface ModalProps {
  onClose: () => void;
  onSave: (data: { title: string; category: string; body: string; tags: string[] }) => void;
  initial?: PromptOut | null;
  versions?: VersionEntry[];
  onRestoreVersion?: (content: string) => void;
}

function PromptModal({ onClose, onSave, initial, versions = [], onRestoreVersion }: ModalProps) {
  const [tab, setTab] = useState<"edit" | "history">("edit");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [category, setCategory] = useState(initial?.category ?? "Other");
  const [body, setBody] = useState(initial?.body ?? "");
  const [tagInput, setTagInput] = useState(initial?.tags?.join(", ") ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const tags = tagInput.split(",").map((t) => t.trim()).filter(Boolean);
    await onSave({ title, category, body, tags });
    setSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-xl rounded-2xl border border-white/10 bg-white/5 backdrop-blur-2xl p-6 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-semibold text-white font-[Montserrat]">
            {initial ? "Edit Prompt" : "New Prompt"}
          </h2>
          <div className="flex items-center gap-2">
            {/* Enhancement L – History tab toggle */}
            {initial && versions.length > 0 && (
              <div className="flex rounded-lg border border-white/10 overflow-hidden">
                <button
                  onClick={() => setTab("edit")}
                  className={`px-3 py-1.5 text-xs font-semibold transition-colors ${tab === "edit" ? "bg-white/15 text-white" : "text-white/40 hover:text-white/70"}`}
                >
                  Edit
                </button>
                <button
                  onClick={() => setTab("history")}
                  className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold transition-colors ${tab === "history" ? "bg-white/15 text-white" : "text-white/40 hover:text-white/70"}`}
                >
                  <Clock size={11} />
                  History
                  <span className="ml-1 text-[9px] bg-white/20 rounded-full px-1.5 py-0.5 font-bold">{versions.length}</span>
                </button>
              </div>
            )}
            <button onClick={onClose} className="text-white/50 hover:text-white transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Enhancement L – History view */}
        {tab === "history" ? (
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {versions.map((v, i) => (
              <div key={i} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-semibold text-white/40 uppercase tracking-widest">
                    Version {versions.length - i}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-white/30">{new Date(v.savedAt).toLocaleString()}</span>
                    <button
                      onClick={() => {
                        onRestoreVersion?.(v.content);
                        setBody(v.content);
                        setTab("edit");
                      }}
                      className="flex items-center gap-1 text-[10px] text-white/50 hover:text-white border border-white/15 hover:border-white/30 rounded-lg px-2 py-1 transition-colors"
                    >
                      <RotateCcw size={9} />
                      Restore
                    </button>
                  </div>
                </div>
                <pre className="text-[11px] text-white/50 leading-relaxed font-mono whitespace-pre-wrap line-clamp-4">{v.content}</pre>
              </div>
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-white/60 mb-1">Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Prompt title..."
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white placeholder-white/30 focus:outline-none focus:border-white/30 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">Category</label>
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full appearance-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white focus:outline-none focus:border-white/30 text-sm"
                >
                  {CATEGORIES.filter((c) => c !== "All").map((c) => (
                    <option key={c} value={c} className="bg-gray-900">{c}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">
                Prompt Text
                <span className="ml-2 text-[10px] text-white/30 font-normal">use {"{variable}"} for placeholders</span>
              </label>
              <textarea
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Enter your prompt here... Use {variable} for placeholders."
                rows={6}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white placeholder-white/30 focus:outline-none focus:border-white/30 text-sm resize-none font-mono"
              />
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">Tags (comma-separated)</label>
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="tag1, tag2, tag3"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white placeholder-white/30 focus:outline-none focus:border-white/30 text-sm"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg border border-white/10 py-2 text-sm text-white/60 hover:text-white hover:border-white/20 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-lg bg-white text-black py-2 text-sm font-semibold hover:bg-white/90 disabled:opacity-50 transition-all"
              >
                {saving ? "Saving…" : "Save Prompt"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function PromptsPage() {
  const router = useRouter();
  const [prompts, setPrompts] = useState<PromptOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<PromptOut | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Enhancement L – version history map, keyed by prompt id
  const [versionsMap, setVersionsMap] = useState<Record<number, VersionEntry[]>>(() => {
    const init: Record<number, VersionEntry[]> = {};
    for (const p of MOCK_PROMPTS) {
      init[p.id] = [{ content: p.body, savedAt: p.created_at }];
    }
    return init;
  });

  useEffect(() => {
    getPrompts()
      .then((data) => {
        setPrompts(data);
        // seed versions for any API prompts not already tracked
        setVersionsMap((prev) => {
          const next = { ...prev };
          for (const p of data) {
            if (!next[p.id]) {
              next[p.id] = [{ content: p.body, savedAt: p.created_at }];
            }
          }
          return next;
        });
      })
      .catch(() => setPrompts(MOCK_PROMPTS))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return prompts.filter((p) => {
      const matchCat = activeCategory === "All" || p.category === activeCategory;
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [prompts, search, activeCategory]);

  async function handleSave(data: { title: string; category: string; body: string; tags: string[] }) {
    if (editingPrompt) {
      // Enhancement L – push old body to version history before saving
      const prevBody = editingPrompt.body;
      if (prevBody !== data.body) {
        setVersionsMap((prev) => {
          const existing = prev[editingPrompt.id] ?? [];
          const next = [{ content: prevBody, savedAt: new Date().toISOString() }, ...existing].slice(0, 10);
          return { ...prev, [editingPrompt.id]: next };
        });
      }
      setPrompts((prev) =>
        prev.map((p) => p.id === editingPrompt.id ? { ...p, ...data } : p)
      );
      setEditingPrompt(null);
    } else {
      try {
        const created = await createPrompt(data);
        setPrompts((prev) => [created, ...prev]);
        setVersionsMap((prev) => ({
          ...prev,
          [created.id]: [{ content: created.body, savedAt: created.created_at }],
        }));
      } catch {
        const mock: PromptOut = {
          id: Date.now(),
          ...data,
          created_at: new Date().toISOString(),
        };
        setPrompts((prev) => [mock, ...prev]);
        setVersionsMap((prev) => ({
          ...prev,
          [mock.id]: [{ content: mock.body, savedAt: mock.created_at }],
        }));
      }
    }
    setShowModal(false);
  }

  async function handleDelete(id: number) {
    try {
      await deletePrompt(id);
    } catch {
      // ignore
    }
    setPrompts((prev) => prev.filter((p) => p.id !== id));
  }

  function handleCopy(prompt: PromptOut) {
    navigator.clipboard.writeText(prompt.body).catch(() => {});
    setCopiedId(prompt.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  function openEdit(prompt: PromptOut) {
    setEditingPrompt(prompt);
    setShowModal(true);
  }

  return (
    <div className="min-h-screen bg-black text-white font-[Montserrat] p-4 sm:p-6 lg:p-8 animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-xl bg-white/5 border border-white/10">
            <BookMarked size={22} className="text-white/80" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Prompt Library</h1>
        </div>
        <p className="text-white/40 text-sm ml-14">Save, organise, and reuse your best prompts</p>
      </div>

      {/* Top bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts..."
            className="w-full rounded-xl border border-white/10 bg-white/5 pl-9 pr-4 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-white/25 backdrop-blur"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60">
              <X size={14} />
            </button>
          )}
        </div>
        <div className="relative">
          <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
          <select
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
            className="appearance-none rounded-xl border border-white/10 bg-white/5 pl-9 pr-8 py-2.5 text-sm text-white focus:outline-none focus:border-white/25"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-gray-900">{c}</option>
            ))}
          </select>
          <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
        </div>
        <button
          onClick={() => { setEditingPrompt(null); setShowModal(true); }}
          className="flex items-center gap-2 rounded-xl bg-white text-black px-4 py-2.5 text-sm font-semibold hover:bg-white/90 transition-all"
        >
          <Plus size={15} />
          New Prompt
        </button>
      </div>

      {/* Category pills */}
      <div className="flex gap-2 flex-wrap mb-6">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs border transition-all ${
              activeCategory === cat
                ? "bg-white text-black border-white"
                : "border-white/15 text-white/50 hover:border-white/30 hover:text-white/70"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-48 rounded-2xl border border-white/5 bg-white/3 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-white/30">
          <BookMarked size={48} className="mb-4 opacity-30" />
          <p className="text-lg font-medium">No prompts found</p>
          <p className="text-sm mt-1">Try a different search or category</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((prompt) => {
            // Enhancement I – variable count badge
            const varCount = (prompt.body.match(/\{(\w+)\}/g) ?? []).length;
            // Enhancement L – version count
            const versionCount = (versionsMap[prompt.id] ?? []).length;

            return (
              <div
                key={prompt.id}
                className="group relative flex flex-col rounded-2xl border border-white/8 bg-white/4 backdrop-blur p-5 hover:border-white/15 hover:bg-white/6 transition-all"
              >
                {/* Card header */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-white truncate text-sm mb-1.5">{prompt.title}</h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${
                          CATEGORY_COLORS[prompt.category] ?? CATEGORY_COLORS.Other
                        }`}
                      >
                        {prompt.category}
                      </span>
                      {/* Enhancement I – variable badge */}
                      {varCount > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs border bg-amber-500/10 text-amber-300 border-amber-500/25">
                          {varCount} var{varCount !== 1 ? "s" : ""}
                        </span>
                      )}
                      {/* Enhancement L – version badge */}
                      {versionCount > 1 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border bg-white/5 text-white/35 border-white/10">
                          <Clock size={9} />
                          v{versionCount}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Preview text */}
                <p className="text-white/40 text-xs leading-relaxed line-clamp-3 flex-1 font-mono">
                  {prompt.body}
                </p>

                {/* Tags */}
                {prompt.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {prompt.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="flex items-center gap-0.5 text-[10px] text-white/35 border border-white/10 rounded-full px-1.5 py-0.5">
                        <Tag size={8} />
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2 mt-4 pt-3 border-t border-white/8">
                  <button
                    onClick={() => handleCopy(prompt)}
                    className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors"
                    title="Copy prompt"
                  >
                    {copiedId === prompt.id ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                    {copiedId === prompt.id ? "Copied!" : "Copy"}
                  </button>
                  {/* Enhancement L – edit button */}
                  <button
                    onClick={() => openEdit(prompt)}
                    className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors"
                    title="Edit prompt"
                  >
                    <Pencil size={13} />
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      sessionStorage.setItem("llmlab_inject_prompt", JSON.stringify({ title: prompt.title, content: prompt.body }));
                      router.push("/playground");
                    }}
                    className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors ml-auto"
                  >
                    <Play size={13} />
                    Use
                  </button>
                  <button
                    onClick={() => handleDelete(prompt.id)}
                    className="flex items-center gap-1.5 text-xs text-white/30 hover:text-red-400 transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Count */}
      {!loading && filtered.length > 0 && (
        <p className="text-white/25 text-xs mt-6 text-center">
          Showing {filtered.length} of {prompts.length} prompts
        </p>
      )}

      {/* Modal */}
      {showModal && (
        <PromptModal
          onClose={() => { setShowModal(false); setEditingPrompt(null); }}
          onSave={handleSave}
          initial={editingPrompt}
          versions={editingPrompt ? (versionsMap[editingPrompt.id] ?? []) : []}
          onRestoreVersion={(content) => {
            if (editingPrompt) {
              setEditingPrompt({ ...editingPrompt, body: content });
            }
          }}
        />
      )}
    </div>
  );
}
