"use client";
import {writeSetting} from "@/lib/api-client";
import {lightAccents} from "@/lib/light-accents";

import { defaults, readPreferences } from "@/lib/playground-preferences";
import { getKeyLifetime, saveKeyLifetime, getRuntimeStats, saveProfile, getNotifications, saveNotifications, getToken, getDashboardStats, type DashboardStats } from "@/lib/api-client";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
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
  DollarSign,
  Palette,
  Moon,
  Sun,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "playground", label: "Playground", icon: Sliders },
  { id: "observability", label: "Observability", icon: Eye },
  { id: "storage", label: "Storage", icon: Database },
  { id: "budgets", label: "Cost Budgets", icon: DollarSign },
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

// ─── Appearance ──────────────────────────────────────────────────────────────

const ACCENTS = [
  { id: "none",    label: "Default",  hex: "#ffffff" },
  { id: "blue",    label: "Blue",     hex: "#60a5fa" },
  { id: "violet",  label: "Violet",   hex: "#a78bfa" },
  { id: "rose",    label: "Rose",     hex: "#fb7185" },
  { id: "amber",   label: "Amber",    hex: "#fbbf24" },
  { id: "emerald", label: "Emerald",  hex: "#34d399" },
  { id: "cyan",    label: "Cyan",     hex: "#22d3ee" },
];

const FONT_SIZES = [
  { id: "sm",  label: "Small",   css: "13px" },
  { id: "md",  label: "Medium",  css: "14px" },
  { id: "lg",  label: "Large",   css: "15px" },
];

const BG_INTENSITIES = [
  { id: "subtle",  label: "Subtle",  blur: "8px",  bg: "rgba(255,255,255,0.03)" },
  { id: "default", label: "Default", blur: "16px", bg: "rgba(255,255,255,0.06)" },
  { id: "heavy",   label: "Heavy",   blur: "28px", bg: "rgba(255,255,255,0.10)" },
];

function applyThemeMode(mode: "dark" | "light") {
  document.documentElement.setAttribute("data-theme", mode);
  if (mode === "light") {
    // clear dark-mode JS overrides so CSS vars from [data-theme="light"] take over
    const r = document.documentElement;
    r.style.removeProperty("--accent");
    r.style.removeProperty("--accent-muted");
  }
}

function applyTheme(accent: string, fontSize: string, bgIntensity: string) {
  const accentDef   = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];
  const fontDef     = FONT_SIZES.find((f) => f.id === fontSize) ?? FONT_SIZES[1];
  const bgDef       = BG_INTENSITIES.find((b) => b.id === bgIntensity) ?? BG_INTENSITIES[1];
  const root = document.documentElement;
  const hex = root.dataset.theme === "light" ? lightAccents[accentDef.id] : accentDef.hex;
  root.style.setProperty("--accent", hex);
  root.style.setProperty("--accent-muted", hex + "33");
  root.style.setProperty("--base-font-size", fontDef.css);
  root.style.setProperty("--glass-blur", bgDef.blur);
  root.style.setProperty("--glass-bg", bgDef.bg);
}

function AppearanceSection() {
  const [theme, setTheme]           = useState<"dark"|"light">(() => typeof window !== "undefined" ? ((localStorage.getItem("llmlab_theme") as "dark"|"light") ?? "dark") : "dark");
  const [accent, setAccent]         = useState<string>(() => typeof window !== "undefined" ? (localStorage.getItem("llmlab_accent") ?? "none") : "none");
  const [fontSize, setFontSize]     = useState<string>(() => typeof window !== "undefined" ? (localStorage.getItem("llmlab_fontsize") ?? "md") : "md");
  const [bgIntensity, setBgIntensity] = useState<string>(() => typeof window !== "undefined" ? (localStorage.getItem("llmlab_bg") ?? "default") : "default");
  const [saved, setSaved]           = useState(false);

  useEffect(() => {
    applyThemeMode(theme);
    localStorage.setItem("llmlab_theme", theme);
  }, [theme]);
  useEffect(() => {
    {
      applyTheme(accent, fontSize, bgIntensity);
      localStorage.setItem("llmlab_accent", accent);
      localStorage.setItem("llmlab_fontsize", fontSize);
      localStorage.setItem("llmlab_bg", bgIntensity);
    }
  }, [accent, fontSize, bgIntensity, theme]);

  const handleSave = () => {
    localStorage.setItem("llmlab_theme", theme);
    localStorage.setItem("llmlab_accent", accent);
    localStorage.setItem("llmlab_fontsize", fontSize);
    localStorage.setItem("llmlab_bg", bgIntensity);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const palette = theme === "light" ? ACCENTS.map(a=>({...a,hex:lightAccents[a.id],label:a.id==="none"?"Slate":a.label})) : ACCENTS;
  const accentDef = palette.find((a) => a.id === accent) ?? ACCENTS[0];

  return (
    <div className="space-y-5">
      {/* Theme mode */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white/90">Theme</h3>
          <p className="text-[11px] text-white/35 mt-0.5">Switch between dark and light backgrounds</p>
        </div>
        <div className="px-6 py-5">
          <div className="grid grid-cols-2 gap-3">
            {([
              { id: "dark",  label: "Dark",  icon: Moon,  preview: "bg-black",   textColor: "text-white/80",  border: "border-white/15" },
              { id: "light", label: "Light", icon: Sun,   preview: "bg-[#f8f8f8]", textColor: "text-black/70", border: "border-black/10" },
            ] as const).map(({ id, label, icon: Icon, preview, textColor, border }) => (
              <button
                key={id}
                onClick={() => setTheme(id)}
                className={cn(
                  "rounded-2xl border-2 p-4 transition-all duration-200 text-left overflow-hidden relative",
                  theme === id
                    ? "border-white/40 shadow-[0_0_0_1px_rgba(255,255,255,0.12)]"
                    : "border-white/8 hover:border-white/20"
                )}
              >
                {/* Preview swatch */}
                <div className={cn("w-full h-16 rounded-xl mb-4 border flex items-end p-2 gap-1", preview, border)}>
                  <div className={cn("h-1.5 rounded-full flex-1 opacity-30", id === "dark" ? "bg-white" : "bg-black")} />
                  <div className={cn("h-1.5 rounded-full w-1/2 opacity-20", id === "dark" ? "bg-white" : "bg-black")} />
                </div>
                <div className="flex items-center gap-2">
                  <Icon size={13} className="text-white/50 shrink-0" />
                  <span className={cn("text-[13px] font-semibold", theme === id ? "text-white" : "text-white/50")}>{label}</span>
                  {theme === id && <Check size={11} className="ml-auto text-white/60" />}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Accent colour */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white/90">Accent Colour</h3>
          <p className="text-[11px] text-white/35 mt-0.5">Tints active nav items, focus rings, and selected states</p>
        </div>
        <div className="px-6 py-5 space-y-5">
          {/* Swatches */}
          <div className="flex flex-wrap gap-2.5">
            {palette.map((a) => {
              const isSelected = accent === a.id;
              const swatchBg = a.hex;
              return (
                <button
                  key={a.id}
                  onClick={() => setAccent(a.id)}
                  title={a.label}
                  className="flex flex-col items-center gap-1.5 group"
                >
                  <div
                    className="w-8 h-8 rounded-full transition-all duration-200 flex items-center justify-center"
                    style={{
                      backgroundColor: swatchBg,
                      boxShadow: isSelected
                        ? `0 0 0 2px rgba(255,255,255,0.15), 0 0 0 4px ${a.hex}`
                        : "none",
                      transform: isSelected ? "scale(1.15)" : "scale(1)",
                    }}
                  >
                    {isSelected && (
                      <Check size={12} className="text-white drop-shadow" style={{ color: a.id === "none" ? "#000" : "#fff" }} />
                    )}
                  </div>
                  <span
                    className="text-[9px] font-semibold uppercase tracking-wide transition-colors"
                    style={{ color: isSelected ? accentDef.hex : theme === "light" ? "#535d69" : "#b6bdc8" }}
                  >
                    {a.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live preview */}
          <div className="rounded-xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
            <div className="px-4 py-2 border-b border-[rgba(255,255,255,0.06)]">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-white/30">Live Preview</span>
            </div>
            <div className="p-4 flex flex-wrap gap-3 items-center">
              {/* Active nav item mock */}
              <div
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] font-semibold relative overflow-hidden"
                style={{
                  background: accentDef.hex === "#ffffff" ? "rgba(255,255,255,0.10)" : accentDef.hex + "18",
                  borderLeft: `2px solid ${accentDef.hex}`,
                  color: accentDef.hex,
                }}
              >
                <div className="w-3 h-3 rounded-sm" style={{ background: accentDef.hex, opacity: 0.8 }} />
                Active Item
              </div>

              {/* Focus ring mock */}
              <div
                className="px-3 py-2 rounded-xl text-[12px] text-white/60 border"
                style={{
                  borderColor: accentDef.hex + "70",
                  boxShadow: `0 0 0 2px ${accentDef.hex}25`,
                }}
              >
                Focused input
              </div>

              {/* Active pill mock */}
              <div
                className="px-3 py-1.5 rounded-full text-[11px] font-semibold"
                style={{
                  background: accentDef.hex + "22",
                  border: `1px solid ${accentDef.hex}50`,
                  color: accentDef.hex,
                }}
              >
                Selected pill
              </div>

              {/* Hex chip */}
              <span className="ml-auto text-[11px] font-mono text-white/30">{accentDef.hex}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Glass intensity */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Glass Intensity</h3>
          <p className="text-[11px] text-white/35 mt-0.5">Controls the blur and opacity of glassmorphic surfaces</p>
        </div>
        <div className="px-6 py-5">
          <div className="grid grid-cols-3 gap-3">
            {BG_INTENSITIES.map((b) => (
              <button
                key={b.id}
                onClick={() => setBgIntensity(b.id)}
                className={cn(
                  "rounded-xl border p-4 transition-all duration-200 text-left",
                  bgIntensity === b.id
                    ? "border-white/25 bg-white/8"
                    : "border-white/8 bg-white/3 hover:border-white/15"
                )}
              >
                {/* Preview swatch */}
                <div className="w-full h-8 rounded-lg mb-3 border border-white/10" style={{ backdropFilter: `blur(${b.blur})`, backgroundColor: b.bg }} />
                <div className={cn("text-[12px] font-semibold", bgIntensity === b.id ? "text-white" : "text-white/50")}>{b.label}</div>
                <div className="text-[10px] text-white/30 mt-0.5">blur {b.blur}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Font size */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Text Size</h3>
          <p className="text-[11px] text-white/35 mt-0.5">Base font size applied across the interface</p>
        </div>
        <div className="px-6 py-5">
          <div className="flex gap-3">
            {FONT_SIZES.map((f) => (
              <button
                key={f.id}
                onClick={() => setFontSize(f.id)}
                className={cn(
                  "flex-1 rounded-xl border py-3 transition-all duration-200 flex flex-col items-center gap-1.5",
                  fontSize === f.id ? "border-white/25 bg-white/8" : "border-white/8 bg-white/3 hover:border-white/15"
                )}
              >
                <span style={{ fontSize: f.css }} className={cn("font-semibold leading-none", fontSize === f.id ? "text-white" : "text-white/50")}>Aa</span>
                <span className={cn("text-[10px]", fontSize === f.id ? "text-white/70" : "text-white/30")}>{f.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Save */}
      <div className="flex justify-between items-center">
        <button
          onClick={() => { setTheme("dark"); setAccent("none"); setFontSize("md"); setBgIntensity("default"); }}
          className="text-[12px] text-white/30 hover:text-white/60 transition-colors underline underline-offset-2"
        >
          Reset to defaults
        </button>
        <button
          onClick={handleSave}
          className={cn(
            "glass-md rounded-xl px-5 py-2.5 text-[12px] font-bold border transition-all duration-300 flex items-center gap-2",
            saved ? "border-white/30 text-white/80" : "border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10 hover:border-white/30"
          )}
        >
          {saved ? <><Check size={13} /> Saved</> : <><Save size={13} /> Save Appearance</>}
        </button>
      </div>
    </div>
  );
}

function ProfileSection() {
  const { user, refresh } = useAuth();
  const [fields, setFields] = useState({
    display_name: user?.display_name ?? "", email: user?.email ?? "", organization: user?.organization ?? "",
  });
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const displayName = user?.display_name ?? "";
  const email = user?.email ?? "";
  const initials = displayName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  async function handleSave() {
    setBusy(true);
    setError("");
    try {
      const updated = await saveProfile(fields);
      setFields({ display_name: updated.display_name ?? "", email: updated.email, organization: updated.organization ?? "" });
      await refresh();
      setSaved(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save profile");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <div className="glass rounded-2xl p-6 border border-[rgba(255,255,255,0.08)]">
        <div className="flex items-center gap-5 mb-6">
          <div className="w-16 h-16 rounded-2xl glass-md border border-[rgba(255,255,255,0.15)] flex items-center justify-center text-[20px] font-bold text-white/60">
            {initials}
          </div>
          <div>
            <div className="text-[16px] font-bold text-white mb-0.5">
              {displayName}
            </div>
            <div className="text-[12px] text-white/40 font-mono">
              {email}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { label: "Display Name", key: "display_name" as const, type: "text" },
            { label: "Email", key: "email" as const, type: "email" },
            { label: "Organization", key: "organization" as const, type: "text" },
          ].map((f) => (
            <div key={f.label}>
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-2 block">
                {f.label}
              </label>
              <input
                type={f.type}
                aria-label={f.label}
                disabled={busy}
                value={fields[f.key]}
                onChange={e => { setFields({ ...fields, [f.key]: e.target.value }); setSaved(false); }}
                className="w-full glass rounded-xl px-4 py-3 text-[13px] text-white/80 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.25)] outline-none transition-all duration-200 bg-transparent font-medium"
              />
            </div>
          ))}
        </div>

        {error && <p role="alert">{error}</p>}
        <div className="mt-5 flex justify-end">
          <button
            disabled={busy}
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

  const {user} = useAuth();
  const [message,setMessage] = useState("");
  useEffect(() => {
    const p = readPreferences(user?.id);
    setStreaming(p.streaming);setAutoSave(p.autoSave);setSyncSettings(p.syncSettings);setDefaultProvider(p.defaultProvider);setDefaultTemp(p.defaultTemp);
  },[user]);
  async function save() {
    if (user) {try {await writeSetting("playground",{streaming,autoSave,syncSettings,defaultProvider,defaultTemp});} catch {setMessage("Save failed");return;}}
    localStorage.setItem(`playground:${user?.id ?? "guest"}`, JSON.stringify({streaming,autoSave,syncSettings,defaultProvider,defaultTemp}));
    setMessage(user ? "Account preferences saved" : "Preferences saved for this browser");
  }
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
            <option value="">First available</option><option value="groq">Groq</option><option value="gemini">Gemini</option><option value="ollama-cloud">Ollama Cloud</option><option value="anthropic" className="bg-black">Anthropic</option>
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
        <button className="glass rounded-xl px-4 py-2 my-4" onClick={save}>Save playground preferences</button> <span role="status">{message}</span>
      </div>
    </div>
  );
}

function RuntimeSection({storage}: {storage: boolean}) {
  const [data,setData] = useState<Awaited<ReturnType<typeof getRuntimeStats>> | null>(null);
  const [error,setError] = useState("");
  useEffect(() => { getRuntimeStats().then(setData).catch(() => setError("Sign in or reconnect to load account statistics")); },[]);
  if (!data) return <p>{error || "Loading…"}</p>;
  const entries = storage ? [["Saved sessions",data.sessions],["Knowledge base documents",data.documents],["Document uploads (bytes)",data.document_bytes],["Training jobs",data.jobs],["Traces",data.traces]]
    : [["Recorded traces",data.traces],["Langfuse configuration",data.langfuse_configured ? "Configured" : "Not configured"],["Langfuse host",data.langfuse_configured ? data.langfuse_host : "—"]];
  return <div className="glass rounded-2xl p-6">{entries.map(([label,value]) => <SettingRow key={label} label={String(label)}><span>{value}</span></SettingRow>)}</div>;
}

function BudgetsSection() {
  const {user} = useAuth();
  const [dailyBudget, setDailyBudget] = useState("10.00");
  const [monthlyBudget, setMonthlyBudget] = useState("200.00");
  const [warnAt80, setWarnAt80] = useState(true);
  const [savedDaily, setSavedDaily] = useState(false);
  const [savedMonthly, setSavedMonthly] = useState(false);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  useEffect(() => {
    getDashboardStats().then(setStats).catch(() => setStats(null));
    getNotifications().then(p=>{setDailyBudget(String(p.dailyBudget ?? 10));setMonthlyBudget(String(p.monthlyBudget ?? 200));}).catch(()=>{});
    setWarnAt80(localStorage.getItem("llmlab_budget_warning:"+user?.id) !== "false");
  }, []);
  const todaySpend = stats?.cost_today_usd ?? 0;
  const monthSpend = stats?.cost_month_usd ?? 0;

  const dailyLimit = parseFloat(dailyBudget) || 10;
  const monthlyLimit = parseFloat(monthlyBudget) || 200;
  const dailyPct = Math.min(100, (todaySpend / dailyLimit) * 100);
  const monthlyPct = Math.min(100, (monthSpend / monthlyLimit) * 100);

  const [budgetError,setBudgetError] = useState("");
  const handleSaveDaily = async () => {
    if (!(Number(dailyBudget) > 0)) return;
    try {await saveNotifications({...(await getNotifications()), dailyBudget:Number(dailyBudget)});setBudgetError("");} catch {setBudgetError("Could not save budget");return;}
    setSavedDaily(true);
    setTimeout(() => setSavedDaily(false), 2000);
  };
  const handleSaveMonthly = async () => {
    if (!(Number(monthlyBudget) > 0)) return;
    try {await saveNotifications({...(await getNotifications()), monthlyBudget:Number(monthlyBudget)});setBudgetError("");} catch {setBudgetError("Could not save budget");return;}
    setSavedMonthly(true);
    setTimeout(() => setSavedMonthly(false), 2000);
  };

  return (
    <div className="space-y-5">
      {budgetError && <p role="alert">{budgetError}</p>}
      {/* Current spend progress */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Current Spend</h3>
        </div>
        {stats ? <div className="px-6 py-5 space-y-5">
          {/* Daily */}
          <div>
            <div className="flex items-center justify-between text-[12px] mb-2">
              <span className="text-white/60 font-medium">Today</span>
              <span className="font-mono text-white/80 font-bold">
                ${todaySpend.toFixed(2)} <span className="text-white/35">/ ${dailyLimit.toFixed(2)}</span>
              </span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all duration-700", dailyPct >= 80 ? "bg-yellow-300/70" : "bg-white/50")}
                style={{ width: `${dailyPct}%` }}
              />
            </div>
            <div className="text-[10px] text-white/30 mt-1">{dailyPct.toFixed(0)}% of daily budget used</div>
          </div>
          {/* Monthly */}
          <div>
            <div className="flex items-center justify-between text-[12px] mb-2">
              <span className="text-white/60 font-medium">This Month</span>
              <span className="font-mono text-white/80 font-bold">
                ${monthSpend.toFixed(2)} <span className="text-white/35">/ ${monthlyLimit.toFixed(2)}</span>
              </span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all duration-700", monthlyPct >= 80 ? "bg-yellow-300/70" : "bg-white/50")}
                style={{ width: `${monthlyPct}%` }}
              />
            </div>
            <div className="text-[10px] text-white/30 mt-1">{monthlyPct.toFixed(0)}% of monthly budget used</div>
          </div>
        </div> : <p className="p-6 text-sm">Spend data unavailable</p>}
      </div>

      {/* Budget inputs */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Budget Limits</h3>
        </div>
        <div className="px-6 py-5 space-y-5">
          {/* Daily budget */}
          <div>
            <label className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-2 block">
              Daily Budget (USD)
            </label>
            <div className="flex items-center gap-3">
              <div className="flex items-center glass rounded-xl px-3.5 py-2.5 border border-[rgba(255,255,255,0.1)] focus-within:border-[rgba(255,255,255,0.25)] transition-all duration-200 flex-1">
                <span className="text-white/40 text-[13px] mr-1">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={dailyBudget}
                  onChange={(e) => setDailyBudget(e.target.value)}
                  className="flex-1 bg-transparent text-[13px] text-white/80 font-mono outline-none"
                />
              </div>
              <button
                onClick={handleSaveDaily}
                className={cn(
                  "glass-md rounded-xl px-4 py-2.5 text-[12px] font-bold border transition-all duration-300 flex items-center gap-2 shrink-0",
                  savedDaily ? "border-white/30 text-white/80" : "border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10"
                )}
              >
                {savedDaily ? <><Check size={12} /> Saved</> : <><Save size={12} /> Save</>}
              </button>
            </div>
          </div>

          {/* Monthly budget */}
          <div>
            <label className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-2 block">
              Monthly Budget (USD)
            </label>
            <div className="flex items-center gap-3">
              <div className="flex items-center glass rounded-xl px-3.5 py-2.5 border border-[rgba(255,255,255,0.1)] focus-within:border-[rgba(255,255,255,0.25)] transition-all duration-200 flex-1">
                <span className="text-white/40 text-[13px] mr-1">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  className="flex-1 bg-transparent text-[13px] text-white/80 font-mono outline-none"
                />
              </div>
              <button
                onClick={handleSaveMonthly}
                className={cn(
                  "glass-md rounded-xl px-4 py-2.5 text-[12px] font-bold border transition-all duration-300 flex items-center gap-2 shrink-0",
                  savedMonthly ? "border-white/30 text-white/80" : "border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10"
                )}
              >
                {savedMonthly ? <><Check size={12} /> Saved</> : <><Save size={12} /> Save</>}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Spend Forecast */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Spend Forecast</h3>
          <p className="text-[11px] text-white/35 mt-0.5">Based on your current usage trend</p>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-white/60">Projected month-end spend</span>
            <span className="text-[16px] font-bold text-white font-mono">$73.40</span>
          </div>
          <div className="flex items-end gap-1 h-12">
            {[12, 18, 15, 22, 28, 31, 35].map((v, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-sm bg-white/30 transition-all"
                style={{ height: `${(v / 35) * 100}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between text-[9px] text-white/25">
            <span>7 days ago</span>
            <span>Today</span>
          </div>
          <div className={cn(
            "rounded-xl px-4 py-3 text-[12px] font-medium",
            73.40 > 200
              ? "bg-red-500/10 text-red-300/80 border border-red-500/20"
              : 73.40 > 160
              ? "bg-yellow-500/10 text-yellow-300/80 border border-yellow-500/20"
              : "bg-white/5 text-white/50 border border-[rgba(255,255,255,0.08)]"
          )}>
            ✓ On track — projected within budget
          </div>
        </div>
      </div>

      {/* Alert threshold */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Alert Settings</h3>
        </div>
        <div className="px-6">
          <SettingRow
            label="Warn at 80% of budget"
            description="Show a warning when daily or monthly spend reaches 80% of your set limit"
          >
            <Toggle checked={warnAt80} onChange={() => { localStorage.setItem("llmlab_budget_warning:"+user?.id, String(!warnAt80)); setWarnAt80(!warnAt80); }} />
          </SettingRow>
        </div>
      </div>
    </div>
  );
}

function NotificationsSection() {
  const [mailConfigured,setMailConfigured] = useState<boolean|null>(null);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [email, setEmail] = useState("");
  const [events, setEvents] = useState({
    budgetWarn: true,
    budgetExceeded: true,
    providerError: false,
    newModel: false,
    fineTuneComplete: true,
  });
  const [webhookUrl, setWebhookUrl] = useState("");
  const [testDone, setTestDone] = useState(false);
  const [saved, setSaved] = useState(false);

  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    getRuntimeStats().then(stats=>{if(current)setMailConfigured(stats.email_configured);}).catch(()=>{});
    getNotifications().then(data => {
      if (!current) return;
      setEmailEnabled(data.emailEnabled);
      setEmail(data.email ?? "");
      setEvents(data.events);
      setWebhookUrl(data.webhookUrl ?? "");
      setError("");
      setReady(true);
    }).catch(() => { if (current) setError("Could not load notification preferences"); });
    return () => { current = false; };
  }, [attempt]);

  const toggleEvent = (key: keyof typeof events) => {
    setSaved(false);
    setEvents(e => ({ ...e, [key]: !e[key] }));
  };

  async function handleSave() {
    setError("");
    setBusy(true);
    try {
      await saveNotifications({ ...(await getNotifications()), emailEnabled, email: email.trim() || null, events, webhookUrl: webhookUrl.trim() || null });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save notifications");
    } finally {
      setBusy(false);
    }
  }
  async function handleTest() {
    setBusy(true);
    setError("");
    setTestDone(false);
    try {
      const url = new URL(webhookUrl);
      if (!["https:", "http:"].includes(url.protocol)) throw new Error("Enter an HTTP or HTTPS webhook URL");
      const res = await fetch(url, { method: "POST", credentials: "omit", redirect: "error",
        referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "llmlab.test" }), signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`Webhook returned HTTP ${res.status}`);
      setTestDone(true);
    } catch (e) {
      setError(e instanceof TypeError ? "Delivery could not be confirmed. Check the URL and its browser CORS settings." : e instanceof Error ? e.message : "Webhook test failed");
    } finally {
      setBusy(false);
    }
  }
  if (!ready) return <p role="status">{error || "Loading notification preferences…"} {error && <button onClick={() => setAttempt(n => n + 1)}>Retry</button>}</p>;
  return (
    <fieldset disabled={busy} className="space-y-5" onChange={() => setSaved(false)}>
      {error && <p role="alert">{error}</p>}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Email Alerts</h3>
          <p className="text-[11px] text-white/35 mt-0.5">{mailConfigured === null ? "Checking mail configuration…" : mailConfigured ? "SMTP configured. The server checks saved alert events every minute." : "Email delivery is off. Configure SMTP_HOST and SMTP_SENDER on the backend to enable outgoing alerts."}</p>
        </div>
        <div className="px-6">
          <SettingRow label="Enable email alerts" description="Send important alerts to your email address">
            <Toggle checked={emailEnabled} onChange={() => { setSaved(false); setEmailEnabled(!emailEnabled); }} />
          </SettingRow>
          {emailEnabled && (
            <SettingRow label="Email address">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="glass rounded-xl px-3.5 py-2 text-[12px] text-white/70 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.22)] outline-none bg-transparent font-mono w-64"
              />
            </SettingRow>
          )}
        </div>
      </div>

      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Alert Events</h3>
          <p className="text-[11px] text-white/35 mt-0.5">Choose which events trigger notifications</p>
        </div>
        <div className="px-6">
          {([
            { key: "budgetWarn" as const, label: "Budget threshold reached (80%)", desc: "Alert when daily or monthly spend hits 80%" },
            { key: "budgetExceeded" as const, label: "Budget limit exceeded", desc: "Alert when spend exceeds your set limit" },
            { key: "providerError" as const, label: "Provider API error", desc: "Alert on repeated provider authentication failures" },
            { key: "newModel" as const, label: "New model available", desc: "Notify when a new model is added to the catalogue" },
            { key: "fineTuneComplete" as const, label: "Fine-tune job complete", desc: "Alert when a training job finishes or fails" },
          ]).map((item) => (
            <SettingRow key={item.key} label={item.label} description={item.desc}>
              <Toggle checked={events[item.key]} onChange={() => toggleEvent(item.key)} />
            </SettingRow>
          ))}
        </div>
      </div>

      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <h3 className="text-[13px] font-semibold text-white">Webhook</h3>
          <p className="text-[11px] text-white/35 mt-0.5">Send alert payloads to an HTTP endpoint</p>
        </div>
        <div className="px-6 py-5">
          <div className="flex items-center gap-3">
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => { setWebhookUrl(e.target.value); setTestDone(false); }}
              placeholder="https://your-service.example.com/webhook"
              className="flex-1 glass rounded-xl px-3.5 py-2.5 text-[12px] text-white/70 border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.22)] outline-none bg-transparent font-mono"
            />
            <button
              onClick={handleTest}
              disabled={!webhookUrl}
              className={cn(
                "glass-md rounded-xl px-4 py-2.5 text-[12px] font-bold border transition-all duration-300 flex items-center gap-2 shrink-0",
                testDone ? "border-white/30 text-white/80" : "border-[rgba(255,255,255,0.18)] text-white/60 hover:text-white hover:bg-white/8 disabled:opacity-30 disabled:cursor-not-allowed"
              )}
            >
              {testDone ? <><Check size={12} /> Sent</> : "Test Webhook"}
            </button>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleSave}
          className={cn(
            "glass-md rounded-xl px-5 py-2.5 text-[12px] font-bold border transition-all duration-300 flex items-center gap-2",
            saved ? "border-white/30 text-white/80" : "border-[rgba(255,255,255,0.18)] text-white hover:bg-white/10 hover:border-white/30"
          )}
        >
          {saved ? <><Check size={13} /> Saved</> : <><Save size={13} /> Save Notifications</>}
        </button>
      </div>
    </fieldset>
  );
}

function SecuritySection() {
  const {user,logout} = useAuth();
  const [days,setDays] = useState(0);
  const [policyError,setPolicyError] = useState("");
  useEffect(()=>{getKeyLifetime().then(setDays).catch(()=>setPolicyError("Sign in to manage provider key lifetime"));},[user]);
  const [minutes,setMinutes] = useState("60");
  const [saved,setSaved] = useState(false);
  useEffect(() => {setMinutes(localStorage.getItem("idle:"+user?.id) ?? "60");},[user]);
  return <div className="glass rounded-2xl p-6 space-y-5"><SettingRow label="Browser inactivity timeout" description="Sign out of this browser after the selected period.">
    <select className="glass p-2 rounded-xl" value={minutes} onChange={e=>{setMinutes(e.target.value);setSaved(false);}}>
      <option value="15">15 minutes</option><option value="60">1 hour</option><option value="480">8 hours</option><option value="0">Never</option>
    </select></SettingRow>
    <SettingRow label="Maximum cloud key age" description="After this period, requests require a replacement key from the provider."><select className="glass p-2" value={days} onChange={e=>{setDays(Number(e.target.value));setSaved(false);}}>{[0,30,90,180].map(n=><option key={n} value={n}>{n?n+" days":"No expiry"}</option>)}</select></SettingRow>
    {policyError && <p role="alert">{policyError}</p>}<button className="glass px-4 py-2 rounded-xl" onClick={async ()=>{try {await saveKeyLifetime(days);setPolicyError("");}catch{setPolicyError("Could not save security preferences");return;}localStorage.setItem("idle:"+user?.id,minutes);window.dispatchEvent(new Event("llmlab:timeout"));setSaved(true);}}>{saved?"Saved":"Save security preferences"}</button>
    <button className="block underline" onClick={logout}>Sign out of this browser</button></div>;
}

export default function SettingsPage() {
  const { user, loading } = useAuth();
  const [activeSection, setActiveSection] = useState("profile");

  const renderSection = () => {
    switch (activeSection) {
      case "profile":
        return loading ? <p>Loading account…</p> : user && getToken() !== "mock-token" ? <ProfileSection key={user.id} /> : <p>Sign in to manage your profile.</p>;
      case "appearance":
        return <AppearanceSection />;
      case "playground":
        return <PlaygroundSection />;
      case "observability":
        return <RuntimeSection storage={false} />;
      case "storage":
        return <RuntimeSection storage />;
      case "budgets":
        return <BudgetsSection />;
      case "notifications":
        return loading ? <p>Loading account…</p> : user && getToken() !== "mock-token" ? <NotificationsSection key={user.id} /> : <p>Sign in to manage your notifications.</p>;
      case "security":
        return <SecuritySection />;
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

      <div className="flex flex-col md:flex-row gap-6">
        {/* Left nav */}
        <aside className="w-full md:w-48 shrink-0">
          <div className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSection(s.id)}
              className={cn(
                "shrink-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[12px] font-medium text-left transition-all duration-200",
                activeSection === s.id
                  ? "glass-md text-white border border-[rgba(255,255,255,0.12)]"
                  : "text-white/40 hover:text-white/75 hover:bg-[rgba(255,255,255,0.04)]"
              )}
            >
              <s.icon size={14} />
              {s.label}
              {activeSection === s.id && (
                <ChevronRight size={11} className="ml-auto text-white/30 hidden md:block" />
              )}
            </button>
          ))}
          </div>
        </aside>

        {/* Content */}
        <div className="flex-1 animate-slide-up">{renderSection()}</div>
      </div>
    </div>
  );
}
