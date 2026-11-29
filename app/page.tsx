"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Plug,
  Library,
  FlaskConical,
  DollarSign,
  TrendingUp,
  Clock,
  Plus,
  Download,
  ArrowRight,
  Activity,
  BookOpen,
  RefreshCw,
} from "lucide-react";
import { PROVIDERS, SESSIONS } from "@/lib/mock-data";
import Link from "next/link";
import { getDashboardStats, getSessions, getProviders, type DashboardStats, type SessionOut, type ProviderOut } from "@/lib/api-client";

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  trend,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ElementType;
  trend: string;
}) {
  return (
    <div className="glass rounded-2xl p-5 hover:bg-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.14)] border border-[rgba(255,255,255,0.08)] transition-all duration-300 group animate-slide-up">
      <div className="flex items-start justify-between mb-4">
        <div className="glass rounded-xl p-2.5 border border-[rgba(255,255,255,0.1)] group-hover:border-[rgba(255,255,255,0.2)] transition-all duration-300">
          <Icon size={16} className="text-white/80" />
        </div>
        <span className="text-[10px] text-white/35 font-medium tracking-wide">
          {trend}
        </span>
      </div>
      <div className="text-3xl font-bold text-white mb-1 tracking-tight">
        {value}
      </div>
      <div className="text-[11px] font-semibold text-white/60 tracking-wide">
        {label}
      </div>
      <div className="text-[10px] text-white/30 mt-0.5">{sub}</div>
    </div>
  );
}

const RECENT_MODELS_MOCK = [
  { modelId: "claude-3-5-sonnet", modelName: "Claude 3.5 Sonnet", provider: "AN", lastUsed: "2 min ago" },
  { modelId: "gpt-4o", modelName: "GPT-4o", provider: "OA", lastUsed: "1 hr ago" },
  { modelId: "llama3:8b", modelName: "Llama 3 8B", provider: "OL", lastUsed: "Yesterday" },
];

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [liveSessions, setLiveSessions] = useState<SessionOut[] | null>(null);
  const [liveProviders, setLiveProviders] = useState<ProviderOut[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAll = useCallback(() => {
    getDashboardStats().then(setStats).catch(() => {});
    getSessions().then(setLiveSessions).catch(() => {});
    getProviders().then(setLiveProviders).catch(() => {});
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30_000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchAll();
    setTimeout(() => setRefreshing(false), 600);
  };

  const spendTrend = stats
    ? stats.cost_yesterday_usd > 0
      ? `${stats.cost_today_usd <= stats.cost_yesterday_usd ? "-" : "+"}${Math.abs(((stats.cost_today_usd - stats.cost_yesterday_usd) / stats.cost_yesterday_usd) * 100).toFixed(0)}% vs yesterday`
      : "No data yesterday"
    : "+4 this week";

  const STATS = stats
    ? [
        { label: "Active Providers", value: String(stats.active_providers), sub: `${stats.total_providers} configured`, icon: Plug, trend: "live" },
        { label: "Total Models", value: stats.total_models.toLocaleString(), sub: "across all providers", icon: Library, trend: "synced" },
        { label: "Sessions Today", value: String(stats.sessions_today), sub: `${stats.total_sessions} total`, icon: FlaskConical, trend: "live" },
        { label: "Est. Spend Today", value: `$${stats.cost_today_usd.toFixed(2)}`, sub: "tracked spend", icon: DollarSign, trend: spendTrend },
      ]
    : [
        { label: "Active Providers", value: "5", sub: "1 warning", icon: Plug, trend: "+1 this week" },
        { label: "Total Models", value: "247", sub: "across all providers", icon: Library, trend: "+18 this week" },
        { label: "Sessions Today", value: "12", sub: "3 active now", icon: FlaskConical, trend: "+4 vs yesterday" },
        { label: "Est. Spend Today", value: "$2.34", sub: "of $50.00 budget", icon: DollarSign, trend: "-12% vs yesterday" },
      ];

  const displayProviders = liveProviders ?? PROVIDERS;
  const displaySessions = liveSessions ?? SESSIONS;
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="p-4 md:p-8 space-y-8 animate-fade-in">
      {/* Hero */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-[28px] font-bold tracking-tight text-white">
              Welcome back
            </h1>
            <button
              onClick={handleRefresh}
              className="glass rounded-lg p-1.5 border border-[rgba(255,255,255,0.08)] text-white/30 hover:text-white/70 hover:border-[rgba(255,255,255,0.2)] transition-all duration-200"
              title="Refresh"
            >
              <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
            </button>
          </div>
          <p className="text-[13px] text-white/45 font-medium tracking-wide flex items-center gap-2">
            {dateStr} · {stats ? `${stats.active_providers} providers connected` : "5 providers connected"}
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-white/40">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/models/local"
            className="glass rounded-xl px-4 py-2.5 text-[12px] font-semibold text-white/70 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.2)] hover:text-white transition-all duration-200 flex items-center gap-2"
          >
            <Download size={13} />
            Pull Model
          </Link>
          <Link
            href="/playground"
            className="glass-md rounded-xl px-4 py-2.5 text-[12px] font-semibold text-white border border-[rgba(255,255,255,0.18)] hover:bg-white/10 hover:border-white/30 transition-all duration-200 flex items-center gap-2"
          >
            <Plus size={13} />
            New Session
          </Link>
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {STATS.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* Quick Actions */}
      <div>
        <p className="text-[11px] font-semibold text-white/30 uppercase tracking-widest mb-3">Quick Actions</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {[
            { href: "/playground",    icon: FlaskConical, label: "New Session",    sub: "Start a new playground session" },
            { href: "/catalogue",     icon: Library,      label: "Browse Models",  sub: "Explore 200+ available models" },
            { href: "/observability", icon: Activity,     label: "View Traces",    sub: "Real-time observability" },
            { href: "/prompts",       icon: BookOpen,     label: "Prompt Library", sub: "Browse saved prompts" },
          ].map((a) => (
            <Link
              key={a.href}
              href={a.href}
              className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] hover:bg-[rgba(255,255,255,0.05)] transition-all duration-200 flex items-center gap-4 group animate-slide-up"
            >
              <div className="glass rounded-xl p-3 border border-[rgba(255,255,255,0.1)] group-hover:border-[rgba(255,255,255,0.2)] transition-all duration-200 shrink-0">
                <a.icon size={16} className="text-white/70 group-hover:text-white/90 transition-colors duration-200" />
              </div>
              <div>
                <div className="text-[13px] font-semibold text-white/80 group-hover:text-white transition-colors duration-200">{a.label}</div>
                <div className="text-[11px] text-white/35 mt-0.5">{a.sub}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Recently Used Models */}
      <div>
        <p className="text-[11px] font-semibold text-white/30 uppercase tracking-widest mb-3">Recently Used Models</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {RECENT_MODELS_MOCK.map((m) => (
            <Link
              href="/playground"
              key={m.modelId}
              className="glass rounded-xl px-4 py-3 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] flex items-center gap-3 shrink-0 transition-all duration-200 group"
            >
              <span className="glass rounded-md px-1.5 py-0.5 text-[9px] font-bold text-white/40 border border-[rgba(255,255,255,0.08)] tracking-widest">{m.provider}</span>
              <div>
                <div className="text-[12px] font-semibold text-white/80 group-hover:text-white transition-colors">{m.modelName}</div>
                <div className="text-[10px] text-white/30">{m.lastUsed}</div>
              </div>
              <ArrowRight size={11} className="text-white/20 group-hover:text-white/50 ml-auto transition-colors" />
            </Link>
          ))}
        </div>
      </div>

      {/* Lower grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Provider health */}
        <div className="md:col-span-2 glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] animate-slide-up">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[13px] font-semibold text-white tracking-wide">
                Provider Health
              </div>
              <div className="text-[10px] text-white/35 mt-0.5">
                {stats ? "Live data" : "Last checked 2 min ago"}
              </div>
            </div>
            <Link
              href="/providers"
              className="text-[11px] text-white/40 hover:text-white/80 flex items-center gap-1 transition-colors duration-200"
            >
              Manage <ArrowRight size={11} />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {liveProviders
              ? liveProviders.map((p) => (
                  <div key={p.id} className="glass rounded-2xl p-4 hover:bg-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.14)] border border-[rgba(255,255,255,0.08)] transition-all duration-300 group">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl glass-md border border-[rgba(255,255,255,0.12)] flex items-center justify-center text-[10px] font-bold text-white/80 tracking-wider">
                        {(p.icon ?? p.slug.slice(0, 2)).toUpperCase()}
                      </div>
                      <div className={`w-2 h-2 rounded-full ${p.is_valid ? "status-connected" : p.is_configured ? "status-warning" : "status-error"}`} />
                    </div>
                    <div className="text-[12px] font-semibold text-white/90 mb-0.5">{p.display_name}</div>
                    <div className="text-[10px] text-white/35">{p.model_count} models</div>
                  </div>
                ))
              : PROVIDERS.map((p) => (
                  <div key={p.id} className="glass rounded-2xl p-4 hover:bg-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.14)] border border-[rgba(255,255,255,0.08)] transition-all duration-300 group">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-9 h-9 rounded-xl glass-md border border-[rgba(255,255,255,0.12)] flex items-center justify-center text-[10px] font-bold text-white/80 tracking-wider">
                        {p.icon}
                      </div>
                      <div className={`w-2 h-2 rounded-full ${p.status === "connected" ? "status-connected" : p.status === "warning" ? "status-warning" : "status-error"}`} />
                    </div>
                    <div className="text-[12px] font-semibold text-white/90 mb-0.5">{p.name}</div>
                    <div className="text-[10px] text-white/35">{p.modelCount} models</div>
                  </div>
                ))}
          </div>
        </div>

        {/* Quick actions */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] animate-slide-up flex flex-col gap-3">
          <div className="text-[13px] font-semibold text-white tracking-wide mb-1">
            Quick Actions
          </div>
          {[
            { label: "New Playground Session", icon: FlaskConical, href: "/playground", sub: "Compare up to 4 models" },
            { label: "Browse Model Catalogue", icon: Library, href: "/catalogue", sub: stats ? `${stats.total_models} models available` : "247 models available" },
            { label: "Start Fine-Tuning", icon: TrendingUp, href: "/studio", sub: "Upload dataset & train" },
            { label: "View Observability", icon: Activity, href: "/observability", sub: "Traces, cost & latency" },
          ].map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className="glass rounded-xl px-3.5 py-3 border border-[rgba(255,255,255,0.07)] hover:border-[rgba(255,255,255,0.18)] hover:bg-[rgba(255,255,255,0.05)] transition-all duration-200 flex items-center gap-3 group"
            >
              <a.icon size={14} className="text-white/40 group-hover:text-white/80 transition-colors duration-200" />
              <div>
                <div className="text-[11px] font-semibold text-white/80 group-hover:text-white transition-colors duration-200">{a.label}</div>
                <div className="text-[10px] text-white/30 mt-0.5">{a.sub}</div>
              </div>
              <ArrowRight size={11} className="ml-auto text-white/20 group-hover:text-white/50 transition-all duration-200 group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </div>

      {/* Recent sessions */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] animate-slide-up overflow-x-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <div className="text-[13px] font-semibold text-white tracking-wide">
            Recent Sessions
          </div>
          <Link
            href="/playground"
            className="text-[11px] text-white/40 hover:text-white/80 flex items-center gap-1 transition-colors duration-200"
          >
            View all <ArrowRight size={11} />
          </Link>
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-[rgba(255,255,255,0.04)]">
              {["Session", "Models", "Messages", "Last Active", ""].map((h) => (
                <th key={h} className="px-5 py-2.5 text-left text-[10px] font-semibold text-white/30 tracking-widest uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {liveSessions
              ? liveSessions.slice(0, 8).map((s) => (
                  <tr key={s.id} className="border-b border-[rgba(255,255,255,0.04)] last:border-0 hover:bg-[rgba(255,255,255,0.03)] transition-colors duration-150">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-white/30" />
                        <span className="text-[12px] font-medium text-white/80">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1">
                        {s.model_ids.slice(0, 2).map((m) => (
                          <span key={m} className="glass rounded-md px-1.5 py-0.5 text-[9px] font-semibold text-white/50 border border-[rgba(255,255,255,0.07)] uppercase tracking-wide">
                            {m.split("-")[0].toUpperCase()}
                          </span>
                        ))}
                        {s.model_ids.length > 2 && <span className="text-[10px] text-white/30">+{s.model_ids.length - 2}</span>}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[12px] text-white/50 font-medium">{s.message_count}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-white/40">
                        <Clock size={11} />
                        {new Date(s.updated_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Link href="/playground" className="text-[10px] text-white/25 hover:text-white/60 transition-colors">
                        Open →
                      </Link>
                    </td>
                  </tr>
                ))
              : SESSIONS.map((s) => (
                  <tr key={s.id} className="border-b border-[rgba(255,255,255,0.04)] last:border-0 hover:bg-[rgba(255,255,255,0.03)] transition-colors duration-150">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-white/30" />
                        <span className="text-[12px] font-medium text-white/80">{s.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1">
                        {s.models.slice(0, 2).map((m) => (
                          <span key={m} className="glass rounded-md px-1.5 py-0.5 text-[9px] font-semibold text-white/50 border border-[rgba(255,255,255,0.07)] uppercase tracking-wide">
                            {m.split("-")[0].toUpperCase()}
                          </span>
                        ))}
                        {s.models.length > 2 && <span className="text-[10px] text-white/30">+{s.models.length - 2}</span>}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[12px] text-white/50 font-medium">{s.messageCount}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-white/40">
                        <Clock size={11} />
                        {s.lastUsed}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, j) => (
                          <div key={j} className={`w-1.5 h-1.5 rounded-full ${j < s.rating ? "bg-white/70" : "bg-white/10"}`} />
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
