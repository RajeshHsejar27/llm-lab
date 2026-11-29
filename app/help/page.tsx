"use client";

import { useState } from "react";
import {
  LayoutDashboard,
  Plug,
  Library,
  FlaskConical,
  BarChart3,
  Cpu,
  HardDrive,
  BookOpen,
  Database,
  Settings,
  ChevronDown,
  Rocket,
  Info,
  Keyboard,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ─────────────────────────── Types ─────────────────────────── */

type Section = "getting-started" | "features" | "shortcuts" | "faq";

/* ─────────────────────────── Data ──────────────────────────── */

const NAV: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: "getting-started", label: "Getting Started", icon: Rocket },
  { id: "features", label: "Features", icon: Info },
  { id: "shortcuts", label: "Keyboard Shortcuts", icon: Keyboard },
  { id: "faq", label: "FAQ", icon: HelpCircle },
];

const FEATURES = [
  {
    icon: LayoutDashboard,
    title: "Dashboard",
    description:
      "High-level overview of your LLM Lab activity — providers connected, models available, active playground sessions, and cumulative spend.",
    howTo: [
      "Visit the Dashboard from the left sidebar.",
      "Hover stat cards for sparkline tooltips.",
      "Click any stat to deep-link into the relevant section.",
    ],
  },
  {
    icon: Plug,
    title: "Providers",
    description:
      "Manage API credentials for OpenAI, Anthropic, OpenRouter, Groq, Gemini, and Ollama. Validate keys, revoke access, and trigger model catalogue syncs.",
    howTo: [
      "Navigate to Providers and click + Add Provider.",
      "Paste your API key and hit Validate.",
      "Click Sync Models to pull the latest model list.",
    ],
  },
  {
    icon: Library,
    title: "Model Catalogue",
    description:
      "Browse 250+ models across all configured providers. Filter by provider, free vs paid tier, and capability tags such as vision, function-calling, or long-context.",
    howTo: [
      "Open Model Catalogue from the sidebar.",
      "Use the filter bar to narrow by provider or capability.",
      "Click a model card to view pricing, context window, and spec sheet.",
    ],
  },
  {
    icon: FlaskConical,
    title: "Playground",
    description:
      "Side-by-side multi-model comparison environment. Run up to 4 models simultaneously, stream responses in real time, and rate outputs with thumbs up/down.",
    howTo: [
      "Open Playground and select up to 4 models from the model picker.",
      "Type your prompt and press ⌘Enter to send.",
      "Use the session history drawer to revisit past runs.",
    ],
  },
  {
    icon: BarChart3,
    title: "Observability",
    description:
      "Real-time traces for every inference call. Charts for cost, latency, and token usage over time. Deep-link directly into Langfuse for full trace inspection.",
    howTo: [
      "Open Observability and select a date range.",
      "Click any trace row to expand the full request/response.",
      "Hit the Langfuse icon to open the trace in Langfuse.",
    ],
  },
  {
    icon: Cpu,
    title: "Fine-Tune Studio",
    description:
      "End-to-end fine-tuning pipeline: upload a JSONL dataset, configure QLoRA hyperparameters, monitor training loss live, export to GGUF, and deploy directly to Ollama.",
    howTo: [
      "Go to Fine-Tune Studio and upload your JSONL file.",
      "Set base model, LoRA rank, learning rate, and epochs.",
      "Click Start Training and watch the live loss chart.",
      "Export to GGUF then Deploy to Ollama when complete.",
    ],
  },
  {
    icon: HardDrive,
    title: "Local Models",
    description:
      "Pull any Ollama-compatible model with a live progress bar. Inspect running models, check VRAM usage, and delete models you no longer need.",
    howTo: [
      "Open Local Models and search for a model name (e.g. llama3.2).",
      "Click Pull — a progress bar tracks the download layer by layer.",
      "Use the trash icon to remove a model and free disk space.",
    ],
  },
  {
    icon: BookOpen,
    title: "Prompt Library",
    description:
      "Save reusable prompt templates organised into categories. One-click insertion into any Playground panel keeps your best prompts always at hand.",
    howTo: [
      "Open Prompt Library and click + New Prompt.",
      "Add a title, category, and prompt body, then save.",
      "In the Playground, click the library icon in any panel to insert a template.",
    ],
  },
  {
    icon: Database,
    title: "RAG Knowledge Base",
    description:
      "Upload PDFs, Markdown, and plain-text documents to build retrieval-augmented context. Attach a knowledge base to any Playground session for grounded responses.",
    howTo: [
      "Navigate to RAG Knowledge Base and create a new KB.",
      "Upload your documents — chunking and embedding happen automatically.",
      "In the Playground, enable RAG and select your knowledge base.",
    ],
  },
  {
    icon: Settings,
    title: "Settings",
    description:
      "Configure daily and monthly cost budgets that pause inference when exceeded. Manage your profile, API preferences, and notification thresholds.",
    howTo: [
      "Open Settings → Security to set spending limits.",
      "Toggle notifications to receive budget alerts by email.",
      "Update your display name and preferred theme in Profile.",
    ],
  },
];

const SHORTCUTS = [
  { keys: "⌘K", action: "Open global search" },
  { keys: "⌘Enter", action: "Send message in Playground" },
  { keys: "Esc", action: "Close modals and drawers" },
  { keys: "⌘N", action: "New Playground session" },
  { keys: "⌘/", action: "Focus search bar" },
];

const FAQ = [
  {
    q: "Does LLM Lab store my API keys?",
    a: "Yes — but securely. Keys are encrypted at rest using Fernet symmetric encryption and are never written to logs or exposed in API responses. Only the last four characters are shown in the UI for identification.",
  },
  {
    q: "Can I use LLM Lab without a GPU?",
    a: "Absolutely. Cloud provider calls (OpenAI, Anthropic, etc.) require no local hardware. Fine-Tune Studio runs in simulation mode when no GPU is detected. Ollama local models require a GPU or Apple Silicon for useful inference speed, but the rest of the app is fully functional without one.",
  },
  {
    q: "Is there a usage limit?",
    a: "LLM Lab itself imposes no hard cap, but you can configure daily and monthly cost budgets in Settings → Security. When a budget is reached, new inference requests are paused and you receive an alert.",
  },
  {
    q: "How do I add my own custom model?",
    a: "Pull any GGUF-compatible model via the Local Models page using its Ollama registry name (e.g. ollama pull my-model). Once pulled it appears automatically in the Model Catalogue and Playground model picker.",
  },
];

/* ─────────────────────────── Sub-components ─────────────────── */

function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)]",
        className
      )}
    >
      {children}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[16px] font-bold text-white tracking-wide mb-4">
      {children}
    </h2>
  );
}

function BodyText({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("text-[12px] text-white/55 leading-relaxed", className)}>
      {children}
    </p>
  );
}

/* ── Getting Started ── */
function GettingStartedSection() {
  return (
    <div className="space-y-4">
      <SectionTitle>Getting Started</SectionTitle>

      {/* Quick Start */}
      <Card>
        <h3 className="text-[13px] font-semibold text-white mb-3">Quick Start — 3 steps</h3>
        <div className="space-y-3">
          {[
            { step: 1, text: "Add a provider API key in the Providers page." },
            { step: 2, text: "Browse available models in the Model Catalogue." },
            { step: 3, text: "Open Playground and start prompting." },
          ].map(({ step, text }) => (
            <div key={step} className="flex items-start gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-[11px] font-bold text-white/70">
                {step}
              </span>
              <BodyText>{text}</BodyText>
            </div>
          ))}
        </div>
      </Card>

      {/* What is LLM Lab */}
      <Card>
        <h3 className="text-[13px] font-semibold text-white mb-2">What is LLM Lab?</h3>
        <BodyText>
          LLM Lab is a self-hosted workbench for engineers and researchers who work with large language
          models. It consolidates everything you need — provider management, model exploration, prompt
          experimentation, cost observability, fine-tuning, and RAG — into a single glassmorphic
          interface. Connect your existing API keys, pull Ollama models locally, and compare outputs
          across providers side by side without switching between half a dozen dashboards.
        </BodyText>
      </Card>
    </div>
  );
}

/* ── Features ── */
function FeaturesSection() {
  return (
    <div className="space-y-4">
      <SectionTitle>Features</SectionTitle>
      {FEATURES.map(({ icon: Icon, title, description, howTo }) => (
        <Card key={title}>
          <div className="flex items-start gap-3 mb-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-white/8 border border-white/10 flex items-center justify-center">
              <Icon size={15} className="text-white/60" />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold text-white leading-tight">{title}</h3>
              <BodyText className="mt-1">{description}</BodyText>
            </div>
          </div>
          <div className="pl-11 space-y-1">
            {howTo.map((step, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-white/20 text-[10px] mt-0.5 flex-shrink-0">›</span>
                <BodyText>{step}</BodyText>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

/* ── Keyboard Shortcuts ── */
function ShortcutsSection() {
  return (
    <div className="space-y-4">
      <SectionTitle>Keyboard Shortcuts</SectionTitle>
      <Card>
        <table className="w-full">
          <thead>
            <tr className="border-b border-white/8">
              <th className="text-left text-[11px] font-semibold text-white/40 pb-2 pr-4">Shortcut</th>
              <th className="text-left text-[11px] font-semibold text-white/40 pb-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {SHORTCUTS.map(({ keys, action }) => (
              <tr key={keys}>
                <td className="py-2.5 pr-4">
                  <kbd className="inline-block px-2 py-0.5 rounded-md bg-white/8 border border-white/12 text-[11px] font-mono text-white/80">
                    {keys}
                  </kbd>
                </td>
                <td className="py-2.5">
                  <BodyText>{action}</BodyText>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ── FAQ ── */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 p-5 text-left"
      >
        <span className="text-[13px] font-semibold text-white">{q}</span>
        <ChevronDown
          size={15}
          className={cn(
            "flex-shrink-0 text-white/40 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      {open && (
        <div className="px-5 pb-5 pt-0 border-t border-white/6">
          <BodyText className="pt-3">{a}</BodyText>
        </div>
      )}
    </div>
  );
}

function FaqSection() {
  return (
    <div className="space-y-4">
      <SectionTitle>FAQ</SectionTitle>
      <div className="space-y-2">
        {FAQ.map((item) => (
          <FaqItem key={item.q} {...item} />
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────── Page ──────────────────────────── */

export default function HelpPage() {
  const [active, setActive] = useState<Section>("getting-started");

  const renderContent = () => {
    switch (active) {
      case "getting-started":
        return <GettingStartedSection />;
      case "features":
        return <FeaturesSection />;
      case "shortcuts":
        return <ShortcutsSection />;
      case "faq":
        return <FaqSection />;
    }
  };

  return (
    <div className="min-h-screen w-full px-6 py-8 md:px-10 md:py-10">
      {/* Hero */}
      <div className="mb-8">
        <h1 className="text-[28px] font-bold text-white tracking-tight leading-tight">
          Help &amp; Manual
        </h1>
        <p className="text-[13px] text-white/45 mt-1 leading-relaxed max-w-lg">
          Everything you need to get the most out of LLM Lab — from your first provider key to
          fine-tuning a custom model.
        </p>
      </div>

      {/* Mobile tabs */}
      <div className="flex md:hidden gap-1 mb-6 overflow-x-auto pb-1">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActive(id)}
            className={cn(
              "flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all duration-150",
              active === id
                ? "bg-white/12 text-white border border-white/15"
                : "text-white/45 hover:text-white/70 hover:bg-white/6 border border-transparent"
            )}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}
      </div>

      {/* Desktop: 2-column layout */}
      <div className="flex gap-6 items-start">
        {/* Sticky sidebar — desktop only */}
        <aside className="hidden md:flex flex-col gap-1 w-52 flex-shrink-0 sticky top-8">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActive(id)}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12px] font-medium transition-all duration-150 text-left",
                active === id
                  ? "glass bg-white/8 text-white border border-white/12"
                  : "text-white/45 hover:text-white/70 hover:bg-white/5 border border-transparent"
              )}
            >
              <Icon size={14} className="flex-shrink-0" />
              {label}
            </button>
          ))}
        </aside>

        {/* Content */}
        <main className="flex-1 min-w-0">{renderContent()}</main>
      </div>
    </div>
  );
}
