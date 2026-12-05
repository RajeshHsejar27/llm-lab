"use client";

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Activity,
  Clock,
  Coins,
  Layers,
  ExternalLink,
  ChevronDown,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import { InfoTip } from "@/components/ui/Tooltip";
import { getTraces, getTraceSummary, getTraceTimeseries, type TraceOut, type TraceSummary, type TimeseriesPoint } from "@/lib/api-client";
import { useState, useEffect } from "react";

function getTooltipStyle(): React.CSSProperties {
  const isLight =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "light";
  return {
    background: isLight ? "rgba(255,255,255,0.97)" : "rgba(10,10,10,0.92)",
    backdropFilter: "blur(20px)",
    border: isLight ? "1px solid rgba(0,0,0,0.1)" : "1px solid rgba(255,255,255,0.1)",
    borderRadius: "12px",
    color: isLight ? "#0a0a0a" : "rgba(255,255,255,0.8)",
    fontSize: "11px",
    fontFamily: "var(--font-montserrat)",
    padding: "10px 14px",
  };
}

export default function ObservabilityPage() {
  const [summary, setSummary] = useState<TraceSummary | null>(null);
  const [traces, setTraces] = useState<TraceOut[] | null>(null);
  const [timeseries, setTimeseries] = useState<TimeseriesPoint[] | null>(null);

  const [hours,setHours] = useState(24);
  const [error,setError] = useState("");
  useEffect(() => {
    let active = true;
    setError(""); setSummary(null); setTraces(null); setTimeseries(null);
    Promise.all([getTraceSummary(hours),getTraces({limit:20,hours}),getTraceTimeseries(hours)]).then(([stats,rows,points]) => {
      if (active) { setSummary(stats); setTraces(rows); setTimeseries(points); }
    }).catch(() => { if(active) setError("Could not load account traces"); });
    return () => { active = false; };
  },[hours]);

  const summaryStats = summary
    ? [
        { label: "Total Requests", value: summary.total_requests.toLocaleString(), change: "live", up: true, icon: Activity },
        { label: "Avg Latency", value: `${(summary.avg_latency_ms / 1000).toFixed(2)}s`, change: "live", up: false, icon: Clock },
        { label: "Total Tokens", value: ((summary.total_input_tokens + summary.total_output_tokens) / 1000).toFixed(0) + "K", change: "live", up: true, icon: Layers },
        { label: "Total Cost", value: `$${summary.total_cost_usd.toFixed(2)}`, change: "live", up: true, icon: Coins },
      ]
    : [
        { label: "Total Requests", value: "—", change: "unavailable", up: true, icon: Activity },
        { label: "Avg Latency", value: "—", change: "unavailable", up: false, icon: Clock },
        { label: "Total Tokens", value: "—", change: "unavailable", up: true, icon: Layers },
        { label: "Total Cost", value: "—", change: "unavailable", up: true, icon: Coins },
      ];

  const displayTraces = traces ?? [];

  const providerSpend = new Map<string, number>();
  const modelSpend = new Map<string, number>();
  for (const trace of displayTraces) {
    providerSpend.set(trace.provider_slug, (providerSpend.get(trace.provider_slug) ?? 0) + trace.cost_usd);
    modelSpend.set(trace.model_id, (modelSpend.get(trace.model_id) ?? 0) + trace.cost_usd);
  }
  const providerCosts = Array.from(providerSpend, ([name, value], index) => ({
    name, value, fill: ["#aaa", "#777", "#555", "#999"][index % 4],
  }));
  const modelCosts = Array.from(modelSpend, ([model, cost]) => ({ model, cost }))
    .sort((a, b) => b.cost - a.cost).slice(0, 5);
  const maxCost = modelCosts[0]?.cost ?? 0;

  return (
    <div className="p-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-white mb-1">
            Observability
          </h1>
          <p className="text-[13px] text-white/45 font-medium">
            Real-time traces, cost breakdowns, and performance metrics
          </p>
        </div>
        <select aria-label="Trace time range" className="glass rounded-xl p-2" value={hours} onChange={e=>setHours(Number(e.target.value))}>
          <option value={1}>Last hour</option><option value={6}>Last 6 hours</option><option value={24}>Last 24 hours</option><option value={168}>Last 7 days</option>
        </select>
      </div>
      {error && <p role="alert">{error}</p>}

      {/* Summary tiles */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {summaryStats.map((s) => (
          <div
            key={s.label}
            className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.14)] hover:bg-[rgba(255,255,255,0.06)] transition-all duration-300 animate-slide-up"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="glass rounded-xl p-2.5 border border-[rgba(255,255,255,0.1)]">
                <s.icon size={15} className="text-white/70" />
              </div>
              <div
                className={`flex items-center gap-1 text-[10px] font-semibold ${
                  s.up ? "text-white/60" : "text-white/60"
                }`}
              >
                {s.up ? (
                  <TrendingUp size={11} />
                ) : (
                  <TrendingDown size={11} />
                )}
                {s.change}
              </div>
            </div>
            <div className="text-[26px] font-bold text-white tracking-tight mb-1">
              {s.value}
            </div>
            <div className="text-[11px] font-medium text-white/45 tracking-wide">
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Latency over time */}
        <div className="col-span-2 glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] animate-slide-up">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="text-[13px] font-semibold text-white tracking-wide">
                Response Latency
              </div>
              <div className="flex items-center gap-1 text-[10px] text-white/35 mt-0.5">
                Average latency per hour
              </div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={timeseries ?? []}>
              <XAxis
                dataKey="time"
                tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}ms`}
              />
              <Tooltip contentStyle={getTooltipStyle()} />
              {timeseries ? (
                <Line type="monotone" dataKey="latency" stroke="rgba(255,255,255,0.85)" strokeWidth={2} dot={false} name="Latency (ms)" />
              ) : (
                <>
                  <Line type="monotone" dataKey="anthropic" stroke="rgba(255,255,255,0.85)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="openai" stroke="rgba(255,255,255,0.5)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="openrouter" stroke="rgba(255,255,255,0.25)" strokeWidth={2} dot={false} />
                </>
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Cost breakdown donut */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] animate-slide-up">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-white tracking-wide mb-1">
            Cost Breakdown
            <InfoTip tip="Shows how your LLM spend is distributed across providers. Costs are calculated from input and output token counts multiplied by each provider's per-token rate." />
          </div>
          <div className="text-[10px] text-white/35 mb-4">By provider across recent traces</div>
          <ResponsiveContainer width="100%" height={140}>
            <PieChart>
              <Pie
                data={providerCosts}
                cx="50%"
                cy="50%"
                innerRadius={40}
                outerRadius={65}
                paddingAngle={3}
                dataKey="value"
              >
                {providerCosts.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={getTooltipStyle()}
                formatter={(v) => [`$${Number(v).toFixed(2)}`, "Cost"]}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-2 mt-2">
            {providerCosts.map((d) => (
              <div key={d.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{ background: d.fill }}
                  />
                  <span className="text-[10px] text-white/45">{d.name}</span>
                </div>
                <span className="text-[10px] text-white/60 font-mono font-semibold">
                  ${d.value.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] animate-slide-up">
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="text-[13px] font-semibold text-white tracking-wide">
              Token Usage
            </div>
            <div className="text-[10px] text-white/35 mt-0.5">
              Total tokens per hour
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={timeseries ?? []} barGap={4}>
            <XAxis
              dataKey={timeseries ? "time" : "model"}
              tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) =>
                v >= 1000 ? `${(v / 1000).toFixed(0)}K` : String(v)
              }
            />
            <Tooltip
              contentStyle={getTooltipStyle()}
              formatter={(v) =>
                Number(v) >= 1000 ? `${(Number(v) / 1000).toFixed(1)}K` : String(v)
              }
            />
            {timeseries ? (
              <Bar dataKey="tokens" fill="rgba(255,255,255,0.55)" radius={[4, 4, 0, 0]} name="Total tokens" />
            ) : (
              <>
                <Bar dataKey="input" fill="rgba(255,255,255,0.55)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="output" fill="rgba(255,255,255,0.2)" radius={[4, 4, 0, 0]} />
              </>
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Cost by Model */}
      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] animate-slide-up">
        <div className="text-[13px] font-semibold text-white tracking-wide mb-1">Cost by Model</div>
        <div className="text-[10px] text-white/35 mb-4">Top 5 models by spend across recent traces</div>
        {modelCosts.map((m) => (
          <div key={m.model} className="flex items-center gap-3 mb-3 last:mb-0">
            <span className="text-[10px] text-white/50 w-36 truncate shrink-0">{m.model}</span>
            <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-white/50 rounded-full transition-all duration-700"
                style={{ width: `${maxCost > 0 ? (m.cost / maxCost) * 100 : 0}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-white/60 w-14 text-right shrink-0">
              ${m.cost.toFixed(3)}
            </span>
          </div>
        ))}
      </div>

      {/* Trace table */}
      <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] animate-slide-up overflow-x-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[rgba(255,255,255,0.06)]">
          <div>
            <div className="text-[13px] font-semibold text-white tracking-wide">
              Recent Traces
            </div>
            <div className="text-[10px] text-white/35 mt-0.5">
              Click a trace to view full details in Langfuse
            </div>
          </div>
          <div className="glass rounded-xl px-3 py-2 border border-[rgba(255,255,255,0.08)] text-[11px] text-white/40 font-medium">
            Showing {displayTraces.length} of {summary?.total_requests ?? displayTraces.length}
          </div>
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-[rgba(255,255,255,0.04)]">
              {[
                { label: "Timestamp", cls: "" },
                { label: "Model", cls: "" },
                { label: "Prompt Preview", cls: "hidden sm:table-cell" },
                { label: "Latency", cls: "" },
                { label: "Tokens", cls: "" },
                { label: "Cost", cls: "" },
                { label: "Rating", cls: "hidden sm:table-cell" },
                { label: "", cls: "" },
              ].map((h) => (
                <th
                  key={h.label}
                  className={`px-5 py-3 text-left text-[10px] font-semibold text-white/25 tracking-widest uppercase ${h.cls}`}
                >
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayTraces.map((t, idx) => {
              const timestamp = new Date(t.created_at).toLocaleTimeString();
              const { provider_slug: provider, model_id: model, latency_ms: latency, cost_usd: cost } = t;
              const prompt = t.prompt_text ?? "—";
              const tokens = t.input_tokens + t.output_tokens;
              const rating = 0;
              return (
              <tr
                key={idx}
                className="border-b border-[rgba(255,255,255,0.04)] last:border-0 hover:bg-[rgba(255,255,255,0.03)] transition-colors duration-150 group"
              >
                <td className="px-5 py-3.5 text-[10px] text-white/40 font-mono whitespace-nowrap">
                  {timestamp}
                </td>
                <td className="px-5 py-3.5">
                  <span className="glass rounded-md px-1.5 py-0.5 text-[9px] font-bold text-white/50 border border-[rgba(255,255,255,0.08)] uppercase tracking-wider">
                    {provider.toUpperCase().slice(0, 2)}
                  </span>
                  <span className="ml-2 text-[11px] text-white/70 font-medium">
                    {model}
                  </span>
                </td>
                <td className="px-5 py-3.5 max-w-[220px] hidden sm:table-cell">
                  <p className="text-[11px] text-white/50 truncate">{prompt}</p>
                </td>
                <td className="px-5 py-3.5 text-[11px] font-mono text-white/60">
                  {latency}ms
                </td>
                <td className="px-5 py-3.5 text-[11px] font-mono text-white/50">
                  {tokens}
                </td>
                <td className="px-5 py-3.5 text-[11px] font-mono text-white/60">
                  ${cost.toFixed(4)}
                </td>
                <td className="px-5 py-3.5 hidden sm:table-cell">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <div key={j} className={`w-1.5 h-1.5 rounded-full ${j < rating ? "bg-white/65" : "bg-white/10"}`} />
                    ))}
                  </div>
                </td>
                <td className="px-5 py-3.5">
                  {t.langfuse_trace_id ? (
                    <a
                      href={`${process.env.NEXT_PUBLIC_LANGFUSE_URL ?? "http://localhost:3100"}/trace/${(t as TraceOut).langfuse_trace_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-white/20 hover:text-white/60 transition-colors opacity-0 group-hover:opacity-100 inline-block"
                      title="View in Langfuse"
                    >
                      <ExternalLink size={12} />
                    </a>
                  ) : (
                    <button className="text-white/20 hover:text-white/60 transition-colors opacity-0 group-hover:opacity-100">
                      <ExternalLink size={12} />
                    </button>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
