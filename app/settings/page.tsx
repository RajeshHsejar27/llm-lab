"use client";

import { useState } from "react";
import {
  User,
  Sliders,
  Eye,
  Database,
  Bell,
  Shield,
  Download,
  Trash2,
  ChevronRight,
  Save,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "playground", label: "Playground", icon: Sliders },
  { id: "observability", label: "Observability", icon: Eye },
  { id: "storage", label: "Storage", icon: Database },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
];

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      onClick={onChange}
      className={cn(
        "w-10 h-5.5 rounded-full border transition-all duration-300 relative flex-shrink-0",
        checked
          ? "bg-white/20 border-white/40"
          : "bg-white/5 border-white/15"
      )}
      style={{ height: "22px" }}
    >
      <div
        className={cn(
          "absolute top-0.5 w-4 h-4 rounded-full bg-white/80 transition-all duration-300 shadow",
          checked ? "left-[calc(100%-18px)]" : "left-0.5"
        )}
      />
    </button>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-[rgba(255,255,255,0.05)] last:border-0">
      <div className="flex-1 mr-8">
        <div className="text-[13px] font-medium text-white/80">{label}</div>
        {description && (
          <div className="text-[11px] text-white/35 mt-0.5 leading-relaxed">
            {description}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

function ProfileSection() {
  const [saved, setSaved] = useState(false);
  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl p-6 border border-[rgba(255,255,255,0.08)]">
        <div className="flex items-center gap-5 mb-6">
          <div className="w-16 h-16 rounded-2xl glass-md border border-[rgba(255,255,255,0.15)] flex items-center justify-center text-[20px] font-bold text-white/60">
            RN
          </div>
          <div>
            <div className="text-[16px] font-bold text-white mb-0.5">
              Rajesh N
            </div>
            <div className="text-[12px] text-white/40 font-mono">
              rajesh.n2@cognizant.com
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { label: "Display Name", placeholder: "Rajesh N", type: "text" },
            {
              label: "Email",
              placeholder: "rajesh.n2@cognizant.com",
              type: "email",
            },
            {
              label: "Organization",
              placeholder: "Cognizant",
              type: "text",
            },
          ].map((f) => (
            <div key={f.label}>
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-2 block">
                {f.label}
              </label>
              <input
                type={f.type}
                placeholder={f.placeholder}
                defaultValue={f.placeholder}
                className="w-full glass rounded-xl px-4 py-3 text-[13px] text-white/80 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.25)] outline-none transition-all duration-200 bg-transparent font-medium"
              />
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={handleSave}
            className={cn(
              "glass-md rounded-xl px-5 py-2.5 text-[12px] font-bold border transition-all duration-300 flex items-center gap-2",
              saved
                ? "border-white/30 text-white/80"
                : "border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10 hover:border-white/30"
            )}
          >
            {saved ? (
              <>
                <Check size={13} /> Saved
              </>
            ) : (
              <>
                <Save size={13} /> Save Changes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function PlaygroundSection() {
  const [streaming, setStreaming] = useState(true);
  const [autoSave, setAutoSave] = useState(true);
  const [syncSettings, setSyncSettings] = useState(false);
  const [defaultProvider, setDefaultProvider] = useState("anthropic");
  const [defaultTemp, setDefaultTemp] = useState(0.7);

  return (
    <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
      <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
        <h3 className="text-[13px] font-semibold text-white">
          Default Playground Preferences
        </h3>
      </div>
      <div className="px-6">
        <SettingRow
          label="Enable streaming"
          description="Stream tokens in real-time as they're generated"
        >
          <Toggle checked={streaming} onChange={() => setStreaming(!streaming)} />
        </SettingRow>
        <SettingRow
          label="Auto-save sessions"
          description="Automatically save all playground sessions"
        >
          <Toggle checked={autoSave} onChange={() => setAutoSave(!autoSave)} />
        </SettingRow>
        <SettingRow
          label="Sync settings across panels"
          description="When enabled, temperature and params are shared across all panels"
        >
          <Toggle
            checked={syncSettings}
            onChange={() => setSyncSettings(!syncSettings)}
          />
        </SettingRow>
        <SettingRow label="Default provider">
          <select
            value={defaultProvider}
            onChange={(e) => setDefaultProvider(e.target.value)}
            className="glass rounded-xl px-3 py-2 text-[12px] text-white/70 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.22)] outline-none bg-transparent font-medium"
          >
            <option value="anthropic" className="bg-black">Anthropic</option>
            <option value="openai" className="bg-black">OpenAI</option>
            <option value="openrouter" className="bg-black">OpenRouter</option>
            <option value="ollama" className="bg-black">Ollama (local)</option>
          </select>
        </SettingRow>
        <SettingRow
          label="Default temperature"
          description={`Controls randomness of responses (current: ${defaultTemp})`}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={defaultTemp}
              onChange={(e) => setDefaultTemp(parseFloat(e.target.value))}
              className="w-28 h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80"
            />
            <span className="text-[12px] font-bold text-white/70 font-mono w-8 text-right">
              {defaultTemp}
            </span>
          </div>
        </SettingRow>
      </div>
    </div>
  );
}

function ObservabilitySection() {
  const [enabled, setEnabled] = useState(true);
  const [traceLevel, setTraceLevel] = useState<"full" | "minimal" | "none">("full");

  return (
    <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
      <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
        <h3 className="text-[13px] font-semibold text-white">
          Observability & Tracing
        </h3>
      </div>
      <div className="px-6">
        <SettingRow
          label="Enable Langfuse tracing"
          description="Send traces to your Langfuse instance for observability"
        >
          <Toggle checked={enabled} onChange={() => setEnabled(!enabled)} />
        </SettingRow>

        {enabled && (
          <>
            <SettingRow label="Langfuse Public Key">
              <input
                type="password"
                defaultValue="pk-lf-••••••••••••••••••"
                className="glass rounded-xl px-3.5 py-2 text-[12px] text-white/60 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.22)] outline-none bg-transparent font-mono w-56"
              />
            </SettingRow>
            <SettingRow label="Langfuse Host">
              <input
                type="url"
                defaultValue="https://cloud.langfuse.com"
                className="glass rounded-xl px-3.5 py-2 text-[12px] text-white/60 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.22)] outline-none bg-transparent font-mono w-56"
              />
            </SettingRow>
            <SettingRow
              label="Trace detail level"
              description="Full traces include complete prompts and responses"
            >
              <div className="flex gap-1.5">
                {(["full", "minimal", "none"] as const).map((level) => (
                  <button
                    key={level}
                    onClick={() => setTraceLevel(level)}
                    className={cn(
                      "glass rounded-lg px-3 py-1.5 text-[11px] font-semibold capitalize border transition-all duration-200",
                      traceLevel === level
                        ? "glass-md border-[rgba(255,255,255,0.2)] text-white"
                        : "border-[rgba(255,255,255,0.07)] text-white/35 hover:text-white/60"
                    )}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </SettingRow>
          </>
        )}
      </div>
    </div>
  );
}

function StorageSection() {
  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">
            Data & Storage
          </h3>
        </div>
        <div className="px-6">
          {[
            {
              label: "Playground sessions",
              size: "14.2 MB",
              count: "47 sessions",
            },
            { label: "Training datasets", size: "284 MB", count: "3 files" },
            {
              label: "Fine-tuned models",
              size: "4.8 GB",
              count: "1 model",
            },
            { label: "Observability traces", size: "3.1 MB", count: "1,284 traces" },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between py-4 border-b border-[rgba(255,255,255,0.05)] last:border-0"
            >
              <div>
                <div className="text-[13px] font-medium text-white/80">
                  {item.label}
                </div>
                <div className="text-[11px] text-white/35 mt-0.5">
                  {item.count}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-[13px] font-bold text-white/60 font-mono">
                  {item.size}
                </span>
                <button className="glass rounded-lg p-2 border border-[rgba(255,255,255,0.08)] text-white/30 hover:text-red-300/60 hover:border-red-300/20 transition-all duration-200">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <button className="glass rounded-2xl px-5 py-3.5 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.2)] text-[12px] font-semibold text-white/60 hover:text-white/90 transition-all duration-200 flex items-center gap-2">
        <Download size={14} />
        Export all data as JSON
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState("profile");

  const renderSection = () => {
    switch (activeSection) {
      case "profile":
        return <ProfileSection />;
      case "playground":
        return <PlaygroundSection />;
      case "observability":
        return <ObservabilitySection />;
      case "storage":
        return <StorageSection />;
      case "notifications":
        return (
          <div className="glass rounded-2xl p-8 border border-[rgba(255,255,255,0.08)] text-center">
            <Bell size={32} className="text-white/20 mx-auto mb-3" />
            <p className="text-[13px] text-white/40">
              Notification settings coming soon
            </p>
          </div>
        );
      case "security":
        return (
          <div className="glass rounded-2xl p-8 border border-[rgba(255,255,255,0.08)] text-center">
            <Shield size={32} className="text-white/20 mx-auto mb-3" />
            <p className="text-[13px] text-white/40">
              Security settings — API key rotation policies, session management
            </p>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="p-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="text-[24px] font-bold tracking-tight text-white mb-1">
          Settings
        </h1>
        <p className="text-[13px] text-white/45 font-medium">
          Manage your account, preferences, and integrations
        </p>
      </div>

      <div className="flex gap-6">
        {/* Left nav */}
        <aside className="w-48 shrink-0 space-y-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSection(s.id)}
              className={cn(
                "w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[12px] font-medium text-left transition-all duration-200",
                activeSection === s.id
                  ? "glass-md text-white border border-[rgba(255,255,255,0.12)]"
                  : "text-white/40 hover:text-white/75 hover:bg-[rgba(255,255,255,0.04)]"
              )}
            >
              <s.icon size={14} />
              {s.label}
              {activeSection === s.id && (
                <ChevronRight size={11} className="ml-auto text-white/30" />
              )}
            </button>
          ))}
        </aside>

        {/* Content */}
        <div className="flex-1 animate-slide-up">{renderSection()}</div>
      </div>
    </div>
  );
}
