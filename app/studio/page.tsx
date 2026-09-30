"use client";

import { useState } from "react";
import {
  CheckCircle,
  Circle,
  Upload,
  ChevronRight,
  Play,
  Square,
  AlertTriangle,
  Cpu,
  Database,
  Settings2,
  Activity,
  Rocket,
  FileJson,
  X,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import {
  BASE_MODELS_FOR_TRAINING,
  FINE_TUNE_JOBS,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const STEPS = [
  { id: 1, label: "Base Model", icon: Cpu },
  { id: 2, label: "Dataset", icon: Database },
  { id: 3, label: "Configuration", icon: Settings2 },
  { id: 4, label: "Training", icon: Activity },
  { id: 5, label: "Deploy", icon: Rocket },
];

const MOCK_LOSS = [
  { step: 0, loss: 2.41 },
  { step: 50, loss: 1.98 },
  { step: 100, loss: 1.62 },
  { step: 150, loss: 1.35 },
  { step: 200, loss: 1.14 },
  { step: 250, loss: 0.98 },
  { step: 300, loss: 0.87 },
  { step: 350, loss: 0.79 },
  { step: 400, loss: 0.74 },
];

const MOCK_LOGS = `[00:00] Initializing Unsloth environment...
[00:02] Loading base model: Llama 3 8B (Q4_K_M)
[00:18] Applying QLoRA configuration: r=16, alpha=32
[00:19] Target modules: q_proj, v_proj, k_proj, o_proj
[00:20] Loading dataset: code_review_pairs.jsonl (3800 samples)
[00:22] Tokenizing 3800 samples...
[00:45] Dataset tokenized. Max seq len: 1024
[00:45] Starting training: 3 epochs, lr=2e-4, batch=4
[step  50] loss=1.982 | grad_norm=0.42 | lr=1.8e-4
[step 100] loss=1.621 | grad_norm=0.38 | lr=1.6e-4
[step 150] loss=1.352 | grad_norm=0.31 | lr=1.4e-4
[step 200] loss=1.141 | grad_norm=0.28 | lr=1.2e-4
[step 250] loss=0.981 | grad_norm=0.24 | lr=1.0e-4
[step 300] loss=0.874 | grad_norm=0.21 | lr=8.0e-5
[step 350] loss=0.792 | grad_norm=0.18 | lr=6.0e-5`;

function StepIndicator({
  currentStep,
  onClick,
}: {
  currentStep: number;
  onClick: (n: number) => void;
}) {
  return (
    <div className="flex items-center gap-0 mb-8">
      {STEPS.map((step, i) => (
        <div key={step.id} className="flex items-center">
          <button
            onClick={() => onClick(step.id)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all duration-200 text-[11px] font-semibold tracking-wide",
              step.id === currentStep
                ? "glass-md text-white border border-[rgba(255,255,255,0.15)]"
                : step.id < currentStep
                ? "text-white/60 hover:text-white/80"
                : "text-white/25 hover:text-white/40"
            )}
          >
            {step.id < currentStep ? (
              <CheckCircle size={13} className="text-white/70" />
            ) : step.id === currentStep ? (
              <step.icon size={13} />
            ) : (
              <Circle size={13} />
            )}
            {step.label}
          </button>
          {i < STEPS.length - 1 && (
            <ChevronRight size={13} className="text-white/15 mx-1" />
          )}
        </div>
      ))}
    </div>
  );
}

function Step1({
  selected,
  onSelect,
}: {
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-4 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">
          Select Base Model
        </h2>
        <p className="text-[12px] text-white/45">
          Choose a base model to fine-tune. Compatible models run on consumer
          GPUs (~6–8 GB VRAM) using QLoRA.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {BASE_MODELS_FOR_TRAINING.map((m) => (
          <button
            key={m.id}
            onClick={() => m.compatible && onSelect(m.id)}
            className={cn(
              "glass rounded-2xl p-5 border text-left transition-all duration-300 group",
              selected === m.id
                ? "border-[rgba(255,255,255,0.3)] bg-[rgba(255,255,255,0.09)] shadow-glow-sm"
                : m.compatible
                ? "border-[rgba(255,255,255,0.08)] hover:border-[rgba(255,255,255,0.18)] hover:bg-[rgba(255,255,255,0.06)]"
                : "border-[rgba(255,255,255,0.04)] opacity-40"
            )}
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="text-[13px] font-bold text-white/90 mb-0.5">
                  {m.name}
                </div>
                <div className="text-[10px] text-white/35">{m.params} parameters</div>
              </div>
              {selected === m.id && (
                <CheckCircle size={16} className="text-white/80 shrink-0" />
              )}
              {!m.compatible && (
                <AlertTriangle size={14} className="text-yellow-300/50 shrink-0" />
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="glass rounded-lg px-2 py-1 border border-[rgba(255,255,255,0.08)]">
                <div className="text-[9px] text-white/30 mb-0.5">VRAM</div>
                <div className="text-[11px] font-bold text-white/70">{m.vram}</div>
              </div>
              <div className="glass rounded-lg px-2 py-1 border border-[rgba(255,255,255,0.08)]">
                <div className="text-[9px] text-white/30 mb-0.5">Size</div>
                <div className="text-[11px] font-bold text-white/70">{m.size}</div>
              </div>
              {!m.compatible && (
                <span className="text-[9px] text-yellow-300/50 ml-auto">
                  Requires A100+
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Step2({ onNext }: { onNext: () => void }) {
  const [dragging, setDragging] = useState(false);
  const [uploaded, setUploaded] = useState(false);

  return (
    <div className="space-y-5 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">
          Dataset Preparation
        </h2>
        <p className="text-[12px] text-white/45">
          Upload a JSONL file with instruction-response pairs. Format:{" "}
          <code className="text-white/60 font-mono text-[11px] bg-white/5 px-1.5 py-0.5 rounded">
            {`{"instruction":"...","output":"..."}`}
          </code>
        </p>
      </div>

      {!uploaded ? (
        <div
          onDragEnter={() => setDragging(true)}
          onDragLeave={() => setDragging(false)}
          onDrop={() => {
            setDragging(false);
            setUploaded(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          className={cn(
            "glass rounded-2xl border-2 border-dashed p-12 text-center transition-all duration-300",
            dragging
              ? "border-white/40 bg-white/05"
              : "border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.2)]"
          )}
        >
          <Upload size={32} className="mx-auto text-white/25 mb-4" />
          <p className="text-[14px] font-semibold text-white/60 mb-1">
            Drop your JSONL file here
          </p>
          <p className="text-[11px] text-white/30 mb-5">
            Supports .jsonl, .csv, .txt · Max 100MB
          </p>
          <button
            onClick={() => setUploaded(true)}
            className="glass-md rounded-xl px-5 py-2.5 text-[12px] font-semibold text-white/80 border border-[rgba(255,255,255,0.14)] hover:border-white/30 hover:text-white transition-all duration-200"
          >
            Browse Files
          </button>
        </div>
      ) : (
        <div className="space-y-4 animate-fade-in">
          <div className="glass rounded-2xl p-4 border border-[rgba(255,255,255,0.12)] flex items-center gap-3">
            <div className="glass rounded-xl p-2.5 border border-[rgba(255,255,255,0.1)]">
              <FileJson size={18} className="text-white/60" />
            </div>
            <div className="flex-1">
              <div className="text-[13px] font-semibold text-white/85">
                code_review_pairs.jsonl
              </div>
              <div className="text-[10px] text-white/40 mt-0.5">
                3,800 samples · 18.4 MB · avg 142 tokens/sample
              </div>
            </div>
            <CheckCircle size={16} className="text-white/70" />
            <button
              onClick={() => setUploaded(false)}
              className="text-white/25 hover:text-white/60 transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          {/* Preview table */}
          <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden">
            <div className="px-4 py-3 border-b border-[rgba(255,255,255,0.06)] text-[11px] font-semibold text-white/50">
              Preview — first 4 rows
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[10px]">
                <thead>
                  <tr className="border-b border-[rgba(255,255,255,0.04)]">
                    {["#", "Instruction", "Output"].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-2.5 text-left text-white/25 font-semibold tracking-widest uppercase"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["1", "Review this Python function for bugs...", "The function has a potential off-by-one error on line 12..."],
                    ["2", "Improve the naming in this code block...", "Consider renaming `x` to `user_count` and `y` to `total_cost`..."],
                    ["3", "Is this SQL query optimal?", "The query performs a full table scan. Add an index on `created_at`..."],
                    ["4", "Suggest refactoring for readability", "Extract the nested loop into a helper method `process_items()`..."],
                  ].map(([n, instruction, output]) => (
                    <tr
                      key={n}
                      className="border-b border-[rgba(255,255,255,0.04)] last:border-0"
                    >
                      <td className="px-4 py-2.5 text-white/25 font-mono">
                        {n}
                      </td>
                      <td className="px-4 py-2.5 text-white/55 max-w-xs truncate">
                        {instruction}
                      </td>
                      <td className="px-4 py-2.5 text-white/40 max-w-xs truncate">
                        {output}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: "Total samples", value: "3,800" },
              { label: "Avg tokens", value: "142" },
              { label: "Est. train time", value: "~55 min" },
              { label: "Est. VRAM", value: "~5.8 GB" },
            ].map((s) => (
              <div
                key={s.label}
                className="glass rounded-xl p-3 border border-[rgba(255,255,255,0.07)] text-center"
              >
                <div className="text-[16px] font-bold text-white/80 mb-0.5">
                  {s.value}
                </div>
                <div className="text-[9px] text-white/30 font-medium">
                  {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Step3({ onNext }: { onNext: () => void }) {
  const [rank, setRank] = useState(16);
  const [alpha, setAlpha] = useState(32);
  const [lr, setLr] = useState(0.0002);
  const [epochs, setEpochs] = useState(3);
  const [quant, setQuant] = useState<"4bit" | "8bit">("4bit");

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">
          Training Configuration
        </h2>
        <p className="text-[12px] text-white/45">
          Configure QLoRA hyperparameters. Defaults work well for most
          fine-tuning tasks.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* LoRA config */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] space-y-4">
          <div className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-1">
            LoRA Adapters
          </div>
          {[
            {
              label: "Rank (r)",
              value: rank,
              set: setRank,
              min: 4,
              max: 64,
              step: 4,
              hint: "Higher = more expressive but slower",
            },
            {
              label: "Alpha",
              value: alpha,
              set: setAlpha,
              min: 8,
              max: 128,
              step: 8,
              hint: "Scaling factor — usually 2× rank",
            },
          ].map((s) => (
            <div key={s.label}>
              <div className="flex justify-between text-[11px] mb-2">
                <span className="text-white/60 font-medium">{s.label}</span>
                <span className="text-white/80 font-mono font-bold">
                  {s.value}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.value}
                onChange={(e) => s.set(Number(e.target.value))}
                className="w-full h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80 [&::-webkit-slider-thumb]:cursor-pointer"
              />
              <div className="text-[9px] text-white/25 mt-1">{s.hint}</div>
            </div>
          ))}

          {/* Quantization */}
          <div>
            <div className="text-[11px] text-white/60 font-medium mb-2">
              Quantization
            </div>
            <div className="flex gap-2">
              {(["4bit", "8bit"] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => setQuant(q)}
                  className={cn(
                    "flex-1 py-2 rounded-xl text-[11px] font-bold tracking-wide border transition-all duration-200",
                    quant === q
                      ? "glass-md border-[rgba(255,255,255,0.2)] text-white"
                      : "glass border-[rgba(255,255,255,0.07)] text-white/40 hover:text-white/70"
                  )}
                >
                  {q === "4bit" ? "4-bit (QLoRA)" : "8-bit"}
                </button>
              ))}
            </div>
            <div className="text-[9px] text-white/25 mt-1.5">
              {quant === "4bit"
                ? "~30% less VRAM, slightly lower quality"
                : "More accurate, requires more VRAM"}
            </div>
          </div>
        </div>

        {/* Training params */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] space-y-4">
          <div className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-1">
            Training Parameters
          </div>
          {[
            {
              label: "Learning Rate",
              value: lr,
              set: setLr,
              min: 0.00001,
              max: 0.001,
              step: 0.00001,
              display: lr.toExponential(1),
              hint: "2e-4 is recommended for most tasks",
            },
            {
              label: "Epochs",
              value: epochs,
              set: setEpochs,
              min: 1,
              max: 10,
              step: 1,
              display: String(epochs),
              hint: "3 epochs is usually sufficient",
            },
          ].map((s) => (
            <div key={s.label}>
              <div className="flex justify-between text-[11px] mb-2">
                <span className="text-white/60 font-medium">{s.label}</span>
                <span className="text-white/80 font-mono font-bold">
                  {s.display}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.value}
                onChange={(e) => s.set(Number(e.target.value))}
                className="w-full h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80"
              />
              <div className="text-[9px] text-white/25 mt-1">{s.hint}</div>
            </div>
          ))}

          {/* Target modules */}
          <div>
            <div className="text-[11px] text-white/60 font-medium mb-2">
              Target Modules
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["q_proj", "v_proj", "k_proj", "o_proj", "up_proj"].map((m) => (
                <span
                  key={m}
                  className="glass rounded-lg px-2 py-1 text-[10px] font-mono text-white/55 border border-[rgba(255,255,255,0.1)]"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* VRAM estimate */}
      <div className="glass rounded-2xl px-5 py-4 border border-[rgba(255,255,255,0.1)] flex items-center gap-4">
        <div className="w-10 h-10 glass rounded-xl border border-[rgba(255,255,255,0.12)] flex items-center justify-center">
          <Cpu size={18} className="text-white/60" />
        </div>
        <div className="flex-1">
          <div className="text-[12px] font-semibold text-white/80">
            Estimated VRAM Usage
          </div>
          <div className="text-[10px] text-white/35 mt-0.5">
            {quant === "4bit" ? "~5.8 GB" : "~8.4 GB"} for {BASE_MODELS_FOR_TRAINING[0].name} with r={rank}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-white/30 mb-1">
            Estimated time
          </div>
          <div className="text-[16px] font-bold text-white/70 font-mono">
            ~55 min
          </div>
        </div>
      </div>
    </div>
  );
}

function Step4() {
  const [running, setRunning] = useState(true);
  const progress = 62;

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[18px] font-bold text-white mb-1">Training Monitor</h2>
          <p className="text-[12px] text-white/45">
            Code Review Bot · Llama 3 8B · QLoRA r=16
          </p>
        </div>
        <button
          onClick={() => setRunning(!running)}
          className={cn(
            "flex items-center gap-2 glass rounded-xl px-4 py-2.5 text-[12px] font-semibold border transition-all duration-200",
            running
              ? "border-[rgba(255,255,255,0.15)] text-white/80 hover:border-red-300/30 hover:text-red-300/70"
              : "border-[rgba(255,255,255,0.1)] text-white/50"
          )}
        >
          {running ? <Square size={13} /> : <Play size={13} />}
          {running ? "Stop" : "Resume"}
        </button>
      </div>

      {/* Progress stepper */}
      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)]">
        <div className="flex items-center gap-0 mb-4">
          {[
            "Tokenizing",
            "Training",
            "Merging",
            "Converting",
            "Deploying",
          ].map((s, i) => (
            <div key={s} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold border mb-1.5 transition-all duration-500",
                    i < 2
                      ? "bg-white/80 border-white/80 text-black"
                      : i === 2
                      ? `border-white/50 text-white/70 ${running ? "animate-pulse-slow" : ""}`
                      : "border-white/15 text-white/25"
                  )}
                >
                  {i < 2 ? "✓" : i + 1}
                </div>
                <span
                  className={cn(
                    "text-[9px] font-medium tracking-wide whitespace-nowrap",
                    i < 2
                      ? "text-white/70"
                      : i === 2
                      ? "text-white/80"
                      : "text-white/25"
                  )}
                >
                  {s}
                </span>
              </div>
              {i < 4 && (
                <div
                  className={cn(
                    "h-0.5 flex-1 mx-1 rounded-full transition-all duration-700",
                    i < 2 ? "bg-white/50" : "bg-white/10"
                  )}
                />
              )}
            </div>
          ))}
        </div>

        {/* Progress bar */}
        <div className="mb-1 flex justify-between text-[10px]">
          <span className="text-white/40 font-medium">Progress</span>
          <span className="text-white/70 font-bold font-mono">{progress}%</span>
        </div>
        <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div
            className={cn(
              "h-full bg-white/60 rounded-full transition-all duration-1000",
              running && "shimmer"
            )}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Loss curve */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)]">
          <div className="text-[12px] font-semibold text-white/70 mb-4">
            Training Loss
          </div>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={MOCK_LOSS}>
              <XAxis
                dataKey="step"
                tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 9 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 9 }}
                axisLine={false}
                tickLine={false}
                domain={[0, 2.5]}
              />
              <Tooltip
                contentStyle={{
                  background: "rgba(10,10,10,0.9)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "10px",
                  fontSize: "10px",
                  color: "rgba(255,255,255,0.8)",
                  fontFamily: "var(--font-montserrat)",
                }}
              />
              <Line
                type="monotone"
                dataKey="loss"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Log console */}
        <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-[rgba(255,255,255,0.06)] text-[10px] font-semibold text-white/40 uppercase tracking-widest flex items-center gap-2">
            <div className={cn("w-1.5 h-1.5 rounded-full", running ? "status-connected animate-pulse-slow" : "status-idle")} />
            Training Log
          </div>
          <div className="flex-1 overflow-y-auto p-3 font-mono text-[9px] text-white/45 leading-relaxed max-h-[168px]">
            {MOCK_LOGS.split("\n").map((line, i) => (
              <div
                key={i}
                className={cn(
                  "py-0.5",
                  line.includes("loss") ? "text-white/65" : ""
                )}
              >
                {line}
              </div>
            ))}
            {running && (
              <div className="text-white/60 animate-pulse-slow">
                [step 400] training...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Step5() {
  return (
    <div className="space-y-5 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">
          Deploy & Test
        </h2>
        <p className="text-[12px] text-white/45">
          Your fine-tuned model has been converted and registered with Ollama.
        </p>
      </div>

      {/* Pipeline status */}
      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.1)] space-y-3">
        {[
          { label: "LoRA adapters saved", done: true },
          { label: "Merged with base model (Llama 3 8B)", done: true },
          { label: "GGUF conversion completed (Q4_K_M)", done: true },
          { label: "Modelfile created", done: true },
          { label: "Registered with Ollama as code-review-bot:v1", done: true },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3">
            <CheckCircle size={15} className="text-white/70 shrink-0" />
            <span className="text-[12px] text-white/75">{s.label}</span>
          </div>
        ))}
      </div>

      {/* Model info card */}
      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] grid grid-cols-2 gap-4">
        {[
          { label: "Model name", value: "code-review-bot:v1" },
          { label: "Base", value: "Llama 3 8B" },
          { label: "Size", value: "4.8 GB (Q4_K_M)" },
          { label: "Training samples", value: "3,800" },
          { label: "Epochs", value: "3" },
          { label: "Final loss", value: "0.74" },
        ].map((s) => (
          <div key={s.label}>
            <div className="text-[10px] text-white/30 mb-0.5 font-medium tracking-wide">
              {s.label}
            </div>
            <div className="text-[12px] font-semibold text-white/80 font-mono">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      <button className="w-full glass-md rounded-2xl py-4 text-[13px] font-bold text-white border border-[rgba(255,255,255,0.2)] hover:bg-white/10 hover:border-white/35 transition-all duration-200 flex items-center justify-center gap-2">
        Test in Playground <ArrowRight size={15} />
      </button>
    </div>
  );
}

export default function StudioPage() {
  const [step, setStep] = useState(1);
  const [selectedBase, setSelectedBase] = useState<string | null>("llama3-8b");

  const canNext =
    (step === 1 && selectedBase !== null) ||
    step === 2 ||
    step === 3 ||
    step === 4 ||
    step === 5;

  return (
    <div className="p-8 animate-fade-in">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-white mb-1">
            Fine-Tune Studio
          </h1>
          <p className="text-[13px] text-white/45 font-medium">
            Train custom LoRA adapters on your data and deploy to Ollama
          </p>
        </div>

        {/* Past jobs */}
        <div className="flex items-center gap-3">
          {FINE_TUNE_JOBS.map((j) => (
            <div
              key={j.id}
              className="glass rounded-2xl px-4 py-2.5 border border-[rgba(255,255,255,0.08)] text-left"
            >
              <div className="flex items-center gap-2 mb-0.5">
                <div
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    j.status === "completed"
                      ? "status-connected"
                      : "status-warning animate-pulse-slow"
                  )}
                />
                <span className="text-[11px] font-semibold text-white/80">
                  {j.name}
                </span>
              </div>
              <div className="text-[9px] text-white/30">{j.status === "running" ? `${j.progress}% · In progress` : `Completed · ${j.duration}`}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-4xl">
        {/* Step indicator */}
        <StepIndicator currentStep={step} onClick={setStep} />

        {/* Step content */}
        <div className="mb-8">
          {step === 1 && (
            <Step1 selected={selectedBase} onSelect={setSelectedBase} />
          )}
          {step === 2 && <Step2 onNext={() => setStep(3)} />}
          {step === 3 && <Step3 onNext={() => setStep(4)} />}
          {step === 4 && <Step4 />}
          {step === 5 && <Step5 />}
        </div>

        {/* Navigation */}
        {step < 5 && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => setStep(Math.max(1, step - 1))}
              className={cn(
                "glass rounded-xl px-5 py-2.5 text-[12px] font-semibold border transition-all duration-200",
                step === 1
                  ? "opacity-0 pointer-events-none"
                  : "border-[rgba(255,255,255,0.1)] text-white/50 hover:text-white/80 hover:border-white/25"
              )}
            >
              ← Back
            </button>
            <button
              onClick={() => setStep(Math.min(5, step + 1))}
              disabled={!canNext}
              className={cn(
                "glass-md rounded-xl px-6 py-2.5 text-[12px] font-bold border transition-all duration-200 flex items-center gap-2",
                canNext
                  ? "border-[rgba(255,255,255,0.22)] text-white hover:bg-white/10 hover:border-white/35"
                  : "border-[rgba(255,255,255,0.08)] text-white/30"
              )}
            >
              {step === 4 ? "View Deploy" : "Continue"}
              <ChevronRight size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
