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
import { TRACES as MOCK_TRACES, LATENCY_DATA, TOKEN_DATA, COST_DATA } from "@/lib/mock-data";
import { getTraces, getTraceSummary, getTraceTimeseries, type TraceOut, type TraceSummary, type TimeseriesPoint } from "@/lib/api-client";
import { useState, useEffect } from "react";

const MODEL_COST_DATA = [
  { model: "claude-3-5-sonnet", cost: 2.41 },
  { model: "gpt-4o", cost: 1.87 },
  { model: "claude-3-haiku", cost: 0.92 },
  { model: "gpt-3.5-turbo", cost: 0.34 },
  { model: "llama3:8b", cost: 0.00 },
];
const maxCost = Math.max(...MODEL_COST_DATA.map((m) => m.cost));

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

  useEffect(() => {
    getTraceSummary().then(setSummary).catch(() => {});
    getTraces({ limit: 20 }).then(setTraces).catch(() => {});
    getTraceTimeseries(24).then(setTimeseries).catch(() => {});
  }, []);

  const summaryStats = summary
    ? [
        { label: "Total Requests", value: summary.total_requests.toLocaleString(), change: "live", up: true, icon: Activity },
        { label: "Avg Latency", value: `${(summary.avg_latency_ms / 1000).toFixed(2)}s`, change: "live", up: false, icon: Clock },
        { label: "Total Tokens", value: ((summary.total_input_tokens + summary.total_output_tokens) / 1000).toFixed(0) + "K", change: "live", up: true, icon: Layers },
        { label: "Total Cost", value: `$${summary.total_cost_usd.toFixed(2)}`, change: "live", up: true, icon: Coins },
      ]
    : [
        { label: "Total Requests", value: "1,284", change: "+12%", up: true, icon: Activity },
        { label: "Avg Latency", value: "1.92s", change: "-8%", up: false, icon: Clock },
        { label: "Total Tokens", value: "2.4M", change: "+18%", up: true, icon: Layers },
        { label: "Total Cost", value: "$5.54", change: "+4%", up: true, icon: Coins },
      ];

  const displayTraces = traces ?? MOCK_TRACES;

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
        {/* Date picker mock */}
        <div className="glass rounded-xl px-4 py-2.5 flex items-center gap-2 border border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.2)] transition-all duration-200">
          <span className="text-[12px] text-white/60 font-medium">
            Last 24 hours
          </span>
          <ChevronDown size={13} className="text-white/30" />
        </div>
      </div>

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
                p50 latency per hour
                <InfoTip tip="p50 (50th percentile) means half of all requests completed faster than this value. It represents the typical latency users experience." />
              </div>
            </div>
            <div className="flex items-center gap-4 text-[10px] text-white/40">
              <span className="flex items-center gap-1.5">
                <span className="w-6 h-0.5 bg-white/80 inline-block rounded-full" />
                Anthropic
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-6 h-0.5 bg-white/50 inline-block rounded-full" />
                OpenAI
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-6 h-0.5 bg-white/25 inline-block rounded-full" />
                OpenRouter
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={timeseries ?? LATENCY_DATA}>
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
          <div className="text-[10px] text-white/35 mb-4">By provider</div>
          <ResponsiveContainer width="100%" height={140}>
            <PieChart>
              <Pie
                data={COST_DATA}
                cx="50%"
                cy="50%"
                innerRadius={40}
                outerRadius={65}
                paddingAngle={3}
                dataKey="value"
              >
                {COST_DATA.map((entry, i) => (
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
            {COST_DATA.map((d) => (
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
              Input vs output tokens per model
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={timeseries ?? TOKEN_DATA} barGap={4}>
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
        <div className="flex items-center gap-4 mt-3 text-[10px] text-white/40">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-2 rounded bg-white/55 inline-block" />
            Input tokens
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-2 rounded bg-white/20 inline-block" />
            Output tokens
          </span>
        </div>
      </div>

      {/* Cost by Model */}
      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] animate-slide-up">
        <div className="text-[13px] font-semibold text-white tracking-wide mb-1">Cost by Model</div>
        <div className="text-[10px] text-white/35 mb-4">Top 5 models by spend</div>
        {MODEL_COST_DATA.map((m) => (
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
            {(displayTraces as (TraceOut | typeof MOCK_TRACES[0])[]).map((t, idx) => {
              const isReal = "model_id" in t;
              const timestamp = isReal ? new Date((t as TraceOut).created_at).toLocaleTimeString() : (t as typeof MOCK_TRACES[0]).timestamp;
              const provider = isReal ? (t as TraceOut).provider_slug : (t as typeof MOCK_TRACES[0]).provider;
              const model = isReal ? (t as TraceOut).model_id : (t as typeof MOCK_TRACES[0]).model;
              const prompt = isReal ? ((t as TraceOut).prompt_text ?? "—") : (t as typeof MOCK_TRACES[0]).prompt;
              const latency = isReal ? (t as TraceOut).latency_ms : (t as typeof MOCK_TRACES[0]).latency;
              const tokens = isReal ? (t as TraceOut).input_tokens + (t as TraceOut).output_tokens : (t as typeof MOCK_TRACES[0]).inputTokens + (t as typeof MOCK_TRACES[0]).outputTokens;
              const cost = isReal ? (t as TraceOut).cost_usd : (t as typeof MOCK_TRACES[0]).cost;
              const rating = isReal ? 0 : (t as typeof MOCK_TRACES[0]).rating;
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
                  {isReal && (t as TraceOut).langfuse_trace_id ? (
                    <a
                      href={`http://localhost:3001/trace/${(t as TraceOut).langfuse_trace_id}`}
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
