"use client";

import { useState, useEffect, useCallback } from "react";
import {
  CheckCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  ExternalLink,
  X,
  Key,
  RefreshCw,
  Trash2,
  Globe,
  ChevronRight,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { PROVIDERS as MOCK_PROVIDERS } from "@/lib/mock-data";
import {
  getProviders,
  configureProvider,
  validateProviderKey,
  revokeProviderKey,
  syncCatalogue,
  type ProviderOut,
  ApiError,
} from "@/lib/api-client";

// Adapter to make real API data look like mock shape for components
type ProviderVM = {
  id: string;
  name: string;
  description: string;
  icon: string;
  status: "connected" | "warning" | "disconnected";
  modelCount: number;
  isConfigured: boolean;
  slug: string;
  baseUrl: string | null;
  lastValidatedAt: string | null;
};

function toVM(p: ProviderOut): ProviderVM {
  return {
    id: p.slug,
    slug: p.slug,
    name: p.display_name,
    description: p.description ?? "",
    icon: p.icon ?? p.display_name.slice(0, 2).toUpperCase(),
    status: p.is_valid ? "connected" : p.is_configured ? "warning" : "disconnected",
    modelCount: p.model_count,
    isConfigured: p.is_configured,
    baseUrl: p.base_url,
    lastValidatedAt: p.last_validated_at,
  };
}

function toVMFromMock(p: (typeof MOCK_PROVIDERS)[0]): ProviderVM {
  return {
    id: p.id,
    slug: p.id,
    name: p.name,
    description: (p as { description?: string }).description ?? "",
    icon: p.icon,
    status: p.status as ProviderVM["status"],
    modelCount: p.modelCount,
    isConfigured: p.status === "connected",
    baseUrl: null,
    lastValidatedAt: null,
  };
}

function StatusBadge({ status }: { status: ProviderVM["status"] }) {
  if (status === "connected")
    return (
      <span className="flex items-center gap-1.5 text-[10px] font-semibold text-white/70 glass rounded-lg px-2 py-1 border border-[rgba(255,255,255,0.1)]">
        <CheckCircle size={10} className="text-white/90" /> Connected
      </span>
    );
  if (status === "warning")
    return (
      <span className="flex items-center gap-1.5 text-[10px] font-semibold text-yellow-300/70 glass rounded-lg px-2 py-1 border border-yellow-300/20">
        <AlertTriangle size={10} className="text-yellow-300/80" /> Warning
      </span>
    );
  return (
    <span className="flex items-center gap-1.5 text-[10px] font-semibold text-red-300/70 glass rounded-lg px-2 py-1 border border-red-300/20">
      Disconnected
    </span>
  );
}

function ProviderCard({ p, onConfigure }: { p: ProviderVM; onConfigure: (p: ProviderVM) => void }) {
  return (
    <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.15)] hover:bg-[rgba(255,255,255,0.06)] transition-all duration-300 group animate-slide-up flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="w-12 h-12 rounded-2xl glass-md border border-[rgba(255,255,255,0.12)] flex items-center justify-center text-[13px] font-bold text-white/80 tracking-wider group-hover:border-[rgba(255,255,255,0.22)] transition-all duration-300">
          {p.icon}
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              p.status === "connected"
                ? "status-connected"
                : p.status === "warning"
                ? "status-warning"
                : "status-error"
            } ${p.status === "connected" ? "animate-pulse-slow" : ""}`}
          />
          <StatusBadge status={p.status} />
        </div>
      </div>

      <div>
        <h3 className="text-[14px] font-bold text-white mb-1 tracking-wide">{p.name}</h3>
        <p className="text-[11px] text-white/45 leading-relaxed">{p.description}</p>
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-[rgba(255,255,255,0.06)]">
        <span className="text-[11px] text-white/40 font-medium">{p.modelCount} models</span>
        <button
          onClick={() => onConfigure(p)}
          className="glass rounded-xl px-3.5 py-2 text-[11px] font-semibold text-white/70 hover:text-white border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.25)] hover:bg-[rgba(255,255,255,0.07)] transition-all duration-200 flex items-center gap-1.5"
        >
          Configure <ChevronRight size={12} />
        </button>
      </div>
    </div>
  );
}

function ConfigureDrawer({
  provider,
  onClose,
  onSaved,
  useLive,
}: {
  provider: ProviderVM;
  onClose: () => void;
  onSaved: () => void;
  useLive: boolean;
}) {
  const [showKey, setShowKey] = useState(false);
  const [key, setKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(provider.baseUrl ?? "");
  const [validating, setValidating] = useState(false);
  const [validated, setValidated] = useState<null | { ok: boolean; msg: string }>(null);
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState("");

  const handleValidate = async () => {
    setValidating(true);
    setValidated(null);
    if (!useLive) {
      setTimeout(() => {
        setValidating(false);
        setValidated({ ok: true, msg: "214 models accessible" });
      }, 1400);
      return;
    }
    try {
      const res = await validateProviderKey(provider.slug);
      setValidated({ ok: res.is_valid, msg: res.message });
    } catch (e) {
      setValidated({ ok: false, msg: e instanceof ApiError ? e.detail : "Validation failed" });
    } finally {
      setValidating(false);
    }
  };

  const handleSave = async () => {
    if (!key && !provider.isConfigured) {
      setError("Please enter an API key");
      return;
    }
    setSaving(true);
    setError("");
    if (!useLive) {
      setTimeout(() => { setSaving(false); onSaved(); onClose(); }, 600);
      return;
    }
    try {
      if (key) {
        await configureProvider(provider.slug, key, baseUrl || undefined);
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async () => {
    setRevoking(true);
    if (!useLive) {
      setTimeout(() => { setRevoking(false); onSaved(); onClose(); }, 600);
      return;
    }
    try {
      await revokeProviderKey(provider.slug);
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : "Revoke failed");
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-[420px] h-full glass-heavy border-l border-[rgba(255,255,255,0.1)] animate-slide-in-right flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[rgba(255,255,255,0.07)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl glass-md border border-[rgba(255,255,255,0.14)] flex items-center justify-center text-[11px] font-bold text-white/80">
              {provider.icon}
            </div>
            <div>
              <div className="text-[14px] font-bold text-white">{provider.name}</div>
              <div className="text-[10px] text-white/35 mt-0.5 flex items-center gap-1">
                <StatusBadge status={provider.status} />
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="glass rounded-xl p-2 hover:bg-white/10 border border-[rgba(255,255,255,0.08)] hover:border-white/20 transition-all duration-200"
          >
            <X size={14} className="text-white/60" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          <div>
            <label className="text-[11px] font-semibold text-white/50 uppercase tracking-widest mb-2.5 flex items-center gap-2">
              <Key size={11} /> API Key
            </label>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center glass rounded-xl px-3.5 py-3 border border-[rgba(255,255,255,0.1)] focus-within:border-[rgba(255,255,255,0.25)] transition-all duration-200">
                <input
                  type={showKey ? "text" : "password"}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  className="flex-1 bg-transparent text-[12px] text-white/80 font-mono outline-none placeholder-white/20"
                  placeholder={provider.isConfigured ? "••••••••••••••••••••" : "Enter API key..."}
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="ml-2 text-white/30 hover:text-white/70 transition-colors"
                >
                  {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
              <button
                onClick={handleValidate}
                disabled={validating}
                className="glass-md rounded-xl px-3.5 py-3 text-[11px] font-semibold text-white/80 border border-[rgba(255,255,255,0.14)] hover:border-white/30 hover:text-white transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap"
              >
                {validating ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle size={12} />}
                {validating ? "Checking..." : "Validate"}
              </button>
            </div>
            {validated?.ok && (
              <p className="text-[10px] text-white/60 mt-2 flex items-center gap-1.5 animate-fade-in">
                <CheckCircle size={10} className="text-white/80" /> {validated.msg}
              </p>
            )}
            {validated && !validated.ok && (
              <p className="text-[10px] text-red-300/70 mt-2 animate-fade-in">{validated.msg}</p>
            )}
          </div>

          <div>
            <label className="text-[11px] font-semibold text-white/50 uppercase tracking-widest mb-2.5 flex items-center gap-2">
              <Globe size={11} /> Base URL
              <span className="text-[9px] text-white/25 normal-case font-normal tracking-normal">(optional override)</span>
            </label>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full glass rounded-xl px-3.5 py-3 text-[12px] text-white/70 font-mono border border-[rgba(255,255,255,0.1)] focus:border-[rgba(255,255,255,0.25)] outline-none transition-all duration-200 bg-transparent"
            />
          </div>

          <a href="#" className="flex items-center gap-2 text-[11px] text-white/35 hover:text-white/70 transition-colors duration-200">
            <ExternalLink size={11} /> View {provider.name} API documentation
          </a>

          <div className="glass rounded-2xl p-4 border border-[rgba(255,255,255,0.07)] space-y-3">
            <div className="text-[10px] font-semibold text-white/30 uppercase tracking-widest mb-3">Connection Stats</div>
            {[
              { label: "Models available", value: String(provider.modelCount) },
              { label: "Avg latency", value: "1.82s" },
              { label: "Requests today", value: "48" },
              { label: "Tokens today", value: "184K" },
              { label: "Cost today", value: "$1.24" },
            ].map((stat) => (
              <div key={stat.label} className="flex justify-between items-center">
                <span className="text-[11px] text-white/40">{stat.label}</span>
                <span className="text-[11px] font-semibold text-white/70 font-mono">{stat.value}</span>
              </div>
            ))}
          </div>

          {error && (
            <p className="text-[11px] text-red-300/70 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[rgba(255,255,255,0.07)] flex items-center justify-between gap-3">
          <button
            onClick={handleRevoke}
            disabled={revoking || !provider.isConfigured}
            className="flex items-center gap-2 text-[11px] text-white/30 hover:text-red-300/70 transition-colors duration-200 disabled:opacity-30"
          >
            {revoking ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
            Revoke key
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="glass rounded-xl px-4 py-2.5 text-[12px] font-semibold text-white/50 border border-[rgba(255,255,255,0.08)] hover:border-white/20 hover:text-white/80 transition-all duration-200"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="glass-md rounded-xl px-4 py-2.5 text-[12px] font-semibold text-white border border-[rgba(255,255,255,0.18)] hover:bg-white/10 hover:border-white/30 transition-all duration-200 flex items-center gap-1.5"
            >
              {saving && <Loader2 size={12} className="animate-spin" />}
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProvidersPage() {
  const [providers, setProviders] = useState<ProviderVM[]>([]);
  const [useLive, setUseLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [configuring, setConfiguring] = useState<ProviderVM | null>(null);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await getProviders();
      setProviders(data.map(toVM));
      setUseLive(true);
    } catch {
      // Backend not running — fall back to mock
      setProviders(MOCK_PROVIDERS.map(toVMFromMock));
      setUseLive(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const connected = providers.filter((p) => p.status === "connected").length;
  const warning = providers.filter((p) => p.status === "warning").length;
  const disconnected = providers.filter((p) => p.status === "disconnected").length;
  const totalModels = providers.reduce((s, p) => s + p.modelCount, 0);

  return (
    <div className="p-8 animate-fade-in">
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-white mb-1.5">Providers</h1>
          <p className="text-[13px] text-white/45 font-medium">
            Manage API keys and connections for cloud and local LLM providers
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!useLive && (
            <span className="text-[10px] text-yellow-300/60 glass rounded-lg px-3 py-1.5 border border-yellow-300/20">
              Mock data — backend offline
            </span>
          )}
          {useLive && (
            <button
              onClick={async () => {
                setSyncing(true);
                try { await syncCatalogue(); await load(); } catch { /* ignore */ }
                finally { setSyncing(false); }
              }}
              disabled={syncing}
              className="glass rounded-xl px-4 py-2 text-[11px] font-semibold text-white/60 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.22)] hover:text-white transition-all duration-200 flex items-center gap-1.5"
            >
              <RefreshCw size={12} className={syncing ? "animate-spin" : ""} />
              {syncing ? "Syncing..." : "Sync Catalogue"}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-8">
        {[
          { label: "Connected", value: String(connected), color: "text-white/80" },
          { label: "Warning", value: String(warning), color: "text-yellow-300/70" },
          { label: "Disconnected", value: String(disconnected), color: "text-white/40" },
          { label: "Total Models", value: String(totalModels), color: "text-white/80" },
        ].map((s) => (
          <div key={s.label} className="glass rounded-2xl px-5 py-4 border border-[rgba(255,255,255,0.08)]">
            <div className={`text-2xl font-bold ${s.color} mb-0.5`}>{s.value}</div>
            <div className="text-[10px] text-white/35 font-medium tracking-wide uppercase">{s.label}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 size={24} className="animate-spin text-white/30" />
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-5">
          {providers.map((p) => (
            <ProviderCard key={p.id} p={p} onConfigure={setConfiguring} />
          ))}
        </div>
      )}

      {configuring && (
        <ConfigureDrawer
          provider={configuring}
          useLive={useLive}
          onClose={() => setConfiguring(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
