"use client";

import { useState, useEffect, useRef, useCallback } from "react";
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
  RefreshCw,
} from "lucide-react";
import { InfoTip } from "@/components/ui/Tooltip";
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
import {
  getFineTuneJobs,
  getFineTuneJob,
  createFineTuneJob,
  cancelFineTuneJob,
  deployFineTuneJob,
  streamJobLogs,
  checkHealth,
  type FineTuneJobOut,
} from "@/lib/api-client";
import Link from "next/link";

const STEPS = [
  { id: 1, label: "Base Model", icon: Cpu },
  { id: 2, label: "Dataset", icon: Database },
  { id: 3, label: "Configuration", icon: Settings2 },
  { id: 4, label: "Training", icon: Activity },
  { id: 5, label: "Deploy", icon: Rocket },
];

const CUSTOM_TOOLTIP = {
  background: "rgba(10,10,10,0.9)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "10px",
  fontSize: "10px",
  color: "rgba(255,255,255,0.8)",
  fontFamily: "var(--font-montserrat)",
};

function StepIndicator({ currentStep, onClick }: { currentStep: number; onClick: (n: number) => void }) {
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
          {i < STEPS.length - 1 && <ChevronRight size={13} className="text-white/15 mx-1" />}
        </div>
      ))}
    </div>
  );
}

// ─── Step 1: Base model ───────────────────────────────────────────────────────

function Step1({ selected, onSelect }: { selected: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="space-y-4 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">Select Base Model</h2>
        <p className="text-[12px] text-white/45">
          Choose a base model to fine-tune. Compatible models run on consumer GPUs (~6–8 GB VRAM) using QLoRA.
          Without a GPU, training runs in simulation mode — the full UI flow still works.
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
                <div className="text-[13px] font-bold text-white/90 mb-0.5">{m.name}</div>
                <div className="text-[10px] text-white/35">{m.params} parameters</div>
              </div>
              {selected === m.id && <CheckCircle size={16} className="text-white/80 shrink-0" />}
              {!m.compatible && <AlertTriangle size={14} className="text-yellow-300/50 shrink-0" />}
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
              {!m.compatible && <span className="text-[9px] text-yellow-300/50 ml-auto">Requires A100+</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Step 2: Dataset ──────────────────────────────────────────────────────────

function Step2({
  file,
  onFile,
}: {
  file: File | null;
  onFile: (f: File | null) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) onFile(dropped);
  };

  return (
    <div className="space-y-5 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">Dataset Preparation</h2>
        <p className="text-[12px] text-white/45">
          Upload a JSONL file with instruction-response pairs. Format:{" "}
          <code className="text-white/60 font-mono text-[11px] bg-white/5 px-1.5 py-0.5 rounded">
            {`{"instruction":"...","output":"..."}`}
          </code>
        </p>
      </div>

      {!file ? (
        <div
          onDragEnter={() => setDragging(true)}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          className={cn(
            "glass rounded-2xl border-2 border-dashed p-12 text-center transition-all duration-300",
            dragging ? "border-white/40 bg-white/05" : "border-[rgba(255,255,255,0.1)] hover:border-[rgba(255,255,255,0.2)]"
          )}
        >
          <Upload size={32} className="mx-auto text-white/25 mb-4" />
          <p className="text-[14px] font-semibold text-white/60 mb-1">Drop your JSONL file here</p>
          <p className="text-[11px] text-white/30 mb-5">Supports .jsonl, .csv, .txt · Max 100MB</p>
          <input ref={inputRef} type="file" accept=".jsonl,.csv,.txt,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
          <button
            onClick={() => inputRef.current?.click()}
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
              <div className="text-[13px] font-semibold text-white/85">{file.name}</div>
              <div className="text-[10px] text-white/40 mt-0.5">
                {(file.size / 1_000_000).toFixed(1)} MB · ready to upload
              </div>
            </div>
            <CheckCircle size={16} className="text-white/70" />
            <button onClick={() => onFile(null)} className="text-white/25 hover:text-white/60 transition-colors">
              <X size={14} />
            </button>
          </div>
          <div className="glass rounded-2xl px-4 py-3 border border-[rgba(255,255,255,0.08)] text-[11px] text-white/45">
            File will be uploaded to MinIO when you start training. The trainer auto-detects instruction/output field names.
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Step 3: Config ───────────────────────────────────────────────────────────

function Step3({
  config,
  onChange,
  baseModel,
}: {
  config: TrainingConfig;
  onChange: (c: Partial<TrainingConfig>) => void;
  baseModel: string;
}) {
  const model = BASE_MODELS_FOR_TRAINING.find((m) => m.id === baseModel);
  const vramEst = config.quantization === "4bit"
    ? `~${5 + (config.loraRank / 16) * 0.4}`.slice(0, 5) + " GB"
    : `~${7 + (config.loraRank / 16) * 0.6}`.slice(0, 5) + " GB";

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">Training Configuration</h2>
        <p className="text-[12px] text-white/45">Configure QLoRA hyperparameters. Defaults work well for most fine-tuning tasks.</p>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* LoRA config */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] space-y-4">
          <div className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-1">LoRA Adapters</div>
          {[
            { label: "Rank (r)", key: "loraRank" as const, min: 4, max: 64, step: 4, hint: "Higher = more expressive but slower", tip: "LoRA rank controls the size of the adapter matrices. Higher rank = more parameters = better fit for complex tasks, but uses more VRAM and trains slower." },
            { label: "Alpha", key: "loraAlpha" as const, min: 8, max: 128, step: 8, hint: "Scaling factor — usually 2× rank", tip: "Alpha scales the LoRA updates. It's commonly set to 2× the rank. A higher alpha relative to rank amplifies the adapter's influence on the base model." },
          ].map((s) => (
            <div key={s.key}>
              <div className="flex justify-between text-[11px] mb-2">
                <span className="flex items-center gap-1 text-white/60 font-medium">
                  {s.label}
                  {"tip" in s && s.tip && <InfoTip tip={s.tip} />}
                </span>
                <span className="text-white/80 font-mono font-bold">{config[s.key]}</span>
              </div>
              <input
                type="range" min={s.min} max={s.max} step={s.step} value={config[s.key]}
                onChange={(e) => onChange({ [s.key]: Number(e.target.value) })}
                className="w-full h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80 [&::-webkit-slider-thumb]:cursor-pointer"
              />
              <div className="text-[9px] text-white/25 mt-1">{s.hint}</div>
            </div>
          ))}
          <div>
            <div className="text-[11px] text-white/60 font-medium mb-2">Quantization</div>
            <div className="flex gap-2">
              {(["4bit", "8bit"] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => onChange({ quantization: q })}
                  className={cn(
                    "flex-1 py-2 rounded-xl text-[11px] font-bold tracking-wide border transition-all duration-200",
                    config.quantization === q
                      ? "glass-md border-[rgba(255,255,255,0.2)] text-white"
                      : "glass border-[rgba(255,255,255,0.07)] text-white/40 hover:text-white/70"
                  )}
                >
                  {q === "4bit" ? "4-bit (QLoRA)" : "8-bit"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Training params */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] space-y-4">
          <div className="text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-1">Training Parameters</div>
          {[
            { label: "Learning Rate", key: "learningRate" as const, min: 0.00001, max: 0.001, step: 0.00001, display: config.learningRate.toExponential(1), hint: "2e-4 is recommended for most tasks" },
            { label: "Epochs", key: "epochs" as const, min: 1, max: 10, step: 1, display: String(config.epochs), hint: "3 epochs is usually sufficient" },
          ].map((s) => (
            <div key={s.key}>
              <div className="flex justify-between text-[11px] mb-2">
                <span className="text-white/60 font-medium">{s.label}</span>
                <span className="text-white/80 font-mono font-bold">{s.display}</span>
              </div>
              <input
                type="range" min={s.min} max={s.max} step={s.step} value={config[s.key]}
                onChange={(e) => onChange({ [s.key]: Number(e.target.value) })}
                className="w-full h-1 appearance-none bg-white/10 rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white/80"
              />
              <div className="text-[9px] text-white/25 mt-1">{s.hint}</div>
            </div>
          ))}
          <div>
            <div className="text-[11px] text-white/60 font-medium mb-2">Target Modules</div>
            <div className="flex flex-wrap gap-1.5">
              {["q_proj", "v_proj", "k_proj", "o_proj", "up_proj"].map((m) => (
                <span key={m} className="glass rounded-lg px-2 py-1 text-[10px] font-mono text-white/55 border border-[rgba(255,255,255,0.1)]">{m}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="glass rounded-2xl px-5 py-4 border border-[rgba(255,255,255,0.1)] flex items-center gap-4">
        <div className="w-10 h-10 glass rounded-xl border border-[rgba(255,255,255,0.12)] flex items-center justify-center">
          <Cpu size={18} className="text-white/60" />
        </div>
        <div className="flex-1">
          <div className="text-[12px] font-semibold text-white/80">Estimated VRAM Usage</div>
          <div className="text-[10px] text-white/35 mt-0.5">
            {vramEst} for {model?.name ?? baseModel} with r={config.loraRank}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-white/30 mb-1">Without GPU</div>
          <div className="text-[13px] font-bold text-white/60">Simulation mode</div>
        </div>
      </div>
    </div>
  );
}

// ─── Step 4: Training monitor ─────────────────────────────────────────────────

function Step4({
  job,
  onCancel,
  backendLive,
}: {
  job: FineTuneJobOut | null;
  onCancel: () => void;
  backendLive: boolean;
}) {
  const [logs, setLogs] = useState<string[]>([]);
  const [lossData, setLossData] = useState<{ step: number; loss: number }[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const MOCK_LOSS = [
    { step: 0, loss: 2.41 }, { step: 50, loss: 1.98 }, { step: 100, loss: 1.62 },
    { step: 150, loss: 1.35 }, { step: 200, loss: 1.14 }, { step: 250, loss: 0.98 },
    { step: 300, loss: 0.87 }, { step: 350, loss: 0.79 }, { step: 400, loss: 0.74 },
  ];

  const MOCK_LOGS = `[00:00] Initializing Unsloth environment...
[00:02] Loading base model: Llama 3 8B (Q4_K_M)
[00:18] Applying QLoRA configuration: r=16, alpha=32
[00:19] Target modules: q_proj, v_proj, k_proj, o_proj
[00:20] Dataset: 3800 samples loaded
[00:45] Starting training: 3 epochs, lr=2e-4, batch=4
[step   50] loss=1.982 | lr=1.8e-4
[step  100] loss=1.621 | lr=1.6e-4
[step  150] loss=1.352 | lr=1.4e-4
[step  200] loss=1.141 | lr=1.2e-4
[step  250] loss=0.981 | lr=1.0e-4
[step  300] loss=0.874 | lr=8.0e-5
[step  350] loss=0.792 | lr=6.0e-5`;

  useEffect(() => {
    if (!job || !backendLive) return;
    abortRef.current = new AbortController();
    streamJobLogs(
      job.id,
      (line) => {
        setLogs((prev) => [...prev, line]);
        // Parse loss from log line
        const m = line.match(/loss=(\d+\.\d+)/);
        const s = line.match(/step\s+(\d+)/);
        if (m && s) {
          setLossData((prev) => [...prev, { step: Number(s[1]), loss: Number(m[1]) }]);
        }
        logRef.current?.scrollTo(0, logRef.current.scrollHeight);
      },
      () => {},
      abortRef.current.signal
    );
    return () => { abortRef.current?.abort(); };
  }, [job?.id, backendLive]);

  const progress = job ? job.progress : 62;
  const running = job ? job.status === "running" : true;
  const displayLogs = backendLive && logs.length > 0 ? logs : MOCK_LOGS.split("\n");
  const displayLoss = lossData.length > 0 ? lossData : MOCK_LOSS;

  const pipelineStages = ["Tokenizing", "Training", "Merging", "Converting", "Deploying"];
  const stageIdx = progress < 20 ? 0 : progress < 85 ? 1 : progress < 90 ? 2 : progress < 95 ? 3 : 4;

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[18px] font-bold text-white mb-1">Training Monitor</h2>
          <p className="text-[12px] text-white/45">
            {job ? `${job.name} · ${job.base_model} · QLoRA r=${job.config?.lora_rank ?? 16}` : "Preparing training run..."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {job && backendLive && (
            <button
              onClick={() => { getFineTuneJob(job.id).then(() => {}); }}
              className="glass rounded-xl p-2 border border-[rgba(255,255,255,0.08)] text-white/40 hover:text-white/70 transition-all duration-200"
              title="Refresh status"
            >
              <RefreshCw size={13} />
            </button>
          )}
          {running && (
            <button
              onClick={onCancel}
              className="flex items-center gap-2 glass rounded-xl px-4 py-2.5 text-[12px] font-semibold border border-[rgba(255,255,255,0.15)] text-white/80 hover:border-red-300/30 hover:text-red-300/70 transition-all duration-200"
            >
              <Square size={13} /> Stop
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)]">
        <div className="flex items-center gap-0 mb-4">
          {pipelineStages.map((s, i) => (
            <div key={s} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold border mb-1.5 transition-all duration-500",
                  i < stageIdx ? "bg-white/80 border-white/80 text-black"
                  : i === stageIdx ? `border-white/50 text-white/70 ${running ? "animate-pulse-slow" : ""}`
                  : "border-white/15 text-white/25"
                )}>
                  {i < stageIdx ? "✓" : i + 1}
                </div>
                <span className={cn(
                  "text-[9px] font-medium tracking-wide whitespace-nowrap",
                  i < stageIdx ? "text-white/70" : i === stageIdx ? "text-white/80" : "text-white/25"
                )}>{s}</span>
              </div>
              {i < 4 && <div className={cn("h-0.5 flex-1 mx-1 rounded-full transition-all duration-700", i < stageIdx ? "bg-white/50" : "bg-white/10")} />}
            </div>
          ))}
        </div>
        <div className="mb-1 flex justify-between text-[10px]">
          <span className="text-white/40 font-medium">Progress</span>
          <span className="text-white/70 font-bold font-mono">{Math.round(progress)}%</span>
        </div>
        <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div
            className={cn("h-full bg-white/60 rounded-full transition-all duration-1000", running && "shimmer")}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Loss curve */}
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)]">
          <div className="text-[12px] font-semibold text-white/70 mb-4">Training Loss</div>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={displayLoss}>
              <XAxis dataKey="step" tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 9 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "rgba(255,255,255,0.3)", fontSize: 9 }} axisLine={false} tickLine={false} domain={[0, 2.5]} />
              <Tooltip contentStyle={CUSTOM_TOOLTIP} />
              <Line type="monotone" dataKey="loss" stroke="rgba(255,255,255,0.75)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Log console */}
        <div className="glass rounded-2xl border border-[rgba(255,255,255,0.08)] overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-[rgba(255,255,255,0.06)] text-[10px] font-semibold text-white/40 uppercase tracking-widest flex items-center gap-2">
            <div className={cn("w-1.5 h-1.5 rounded-full", running ? "status-connected animate-pulse-slow" : "status-idle")} />
            {backendLive && job ? "Live Logs" : "Training Log"}
          </div>
          <div ref={logRef} className="flex-1 overflow-y-auto p-3 font-mono text-[9px] text-white/45 leading-relaxed max-h-[168px]">
            {displayLogs.map((line, i) => (
              <div key={i} className={cn("py-0.5", line.includes("loss=") ? "text-white/65" : line.includes("ERROR") || line.includes("FATAL") ? "text-red-300/60" : "")}>
                {line}
              </div>
            ))}
            {running && backendLive && (
              <div className="text-white/40 animate-pulse-slow">streaming...</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Step 5: Deploy ───────────────────────────────────────────────────────────

function Step5({
  job,
  backendLive,
  onDeploy,
  deploying,
}: {
  job: FineTuneJobOut | null;
  backendLive: boolean;
  onDeploy: () => void;
  deploying: boolean;
}) {
  const modelName = job?.output_model_name ?? "code-review-bot:v1";
  const isComplete = job?.status === "completed";

  return (
    <div className="space-y-5 animate-slide-up">
      <div>
        <h2 className="text-[18px] font-bold text-white mb-1">Deploy & Test</h2>
        <p className="text-[12px] text-white/45">
          {isComplete
            ? "Your fine-tuned model has been converted and registered with Ollama."
            : "Training pipeline status."}
        </p>
      </div>

      <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.1)] space-y-3">
        {[
          { label: "LoRA adapters saved", done: true },
          { label: "Merged with base model", done: isComplete || !backendLive },
          { label: "GGUF conversion completed (Q4_K_M)", done: isComplete || !backendLive },
          { label: "Modelfile created", done: isComplete || !backendLive },
          { label: `Registered with Ollama as ${modelName}`, done: isComplete || !backendLive },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3">
            {s.done ? (
              <CheckCircle size={15} className="text-white/70 shrink-0" />
            ) : (
              <Circle size={15} className="text-white/25 shrink-0" />
            )}
            <span className={cn("text-[12px]", s.done ? "text-white/75" : "text-white/35")}>{s.label}</span>
          </div>
        ))}
      </div>

      {(isComplete || !backendLive) && (
        <div className="glass rounded-2xl p-5 border border-[rgba(255,255,255,0.08)] grid grid-cols-2 gap-4">
          {[
            { label: "Model name", value: modelName },
            { label: "Base", value: job?.base_model ?? "Llama 3 8B" },
            { label: "Training samples", value: job?.dataset_row_count?.toLocaleString() ?? "3,800" },
            { label: "Epochs", value: String(job?.config?.epochs ?? 3) },
            { label: "Final loss", value: job?.final_loss != null ? job.final_loss.toFixed(4) : "0.74" },
            { label: "Status", value: job?.status ?? "completed" },
          ].map((s) => (
            <div key={s.label}>
              <div className="text-[10px] text-white/30 mb-0.5 font-medium tracking-wide">{s.label}</div>
              <div className="text-[12px] font-semibold text-white/80 font-mono">{s.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={onDeploy}
          disabled={deploying || (!isComplete && backendLive)}
          className={cn(
            "flex-1 glass-md rounded-2xl py-4 text-[13px] font-bold border transition-all duration-200 flex items-center justify-center gap-2",
            isComplete || !backendLive
              ? "text-white border-[rgba(255,255,255,0.2)] hover:bg-white/10 hover:border-white/35"
              : "text-white/30 border-[rgba(255,255,255,0.08)]"
          )}
        >
          {deploying ? <RefreshCw size={15} className="animate-spin" /> : <Rocket size={15} />}
          {deploying ? "Registering..." : "Register with Ollama"}
        </button>
        <Link
          href="/models/local"
          className="glass rounded-2xl px-6 py-4 text-[13px] font-bold text-white/70 border border-[rgba(255,255,255,0.1)] hover:border-white/25 hover:text-white transition-all duration-200 flex items-center gap-2 whitespace-nowrap"
        >
          View Local Models <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface TrainingConfig {
  loraRank: number;
  loraAlpha: number;
  learningRate: number;
  epochs: number;
  quantization: "4bit" | "8bit";
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function StudioPage() {
  const [step, setStep] = useState(1);
  const [selectedBase, setSelectedBase] = useState<string | null>("llama3-8b");
  const [datasetFile, setDatasetFile] = useState<File | null>(null);
  const [jobName, setJobName] = useState("My Fine-Tune");
  const [config, setConfig] = useState<TrainingConfig>({
    loraRank: 16,
    loraAlpha: 32,
    learningRate: 2e-4,
    epochs: 3,
    quantization: "4bit",
  });

  const [activeJob, setActiveJob] = useState<FineTuneJobOut | null>(null);
  const [pastJobs, setPastJobs] = useState<FineTuneJobOut[]>([]);
  const [backendLive, setBackendLive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pollRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    checkHealth().then((alive) => {
      setBackendLive(alive);
      if (alive) {
        getFineTuneJobs().then((jobs) => {
          setPastJobs(jobs);
          const running = jobs.find((j) => j.status === "running" || j.status === "pending");
          if (running) {
            setActiveJob(running);
            setStep(4);
          }
        }).catch(() => {});
      }
    });
  }, []);

  // Poll active job status
  useEffect(() => {
    if (!activeJob || !backendLive) return;
    if (activeJob.status === "completed" || activeJob.status === "failed") return;

    pollRef.current = setInterval(async () => {
      try {
        const updated = await getFineTuneJob(activeJob.id);
        setActiveJob(updated);
        if (updated.status === "completed") {
          setStep(5);
          clearInterval(pollRef.current!);
          getFineTuneJobs().then(setPastJobs).catch(() => {});
        } else if (updated.status === "failed") {
          setError(updated.error_message ?? "Training failed");
          clearInterval(pollRef.current!);
        }
      } catch {
        // keep polling
      }
    }, 4000);

    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [activeJob?.id, backendLive]);

  const canNext =
    (step === 1 && selectedBase !== null) ||
    (step === 2 && datasetFile !== null) ||
    step === 3 ||
    step === 4 ||
    step === 5;

  const handleStartTraining = async () => {
    if (!selectedBase || !datasetFile) return;
    if (!backendLive) {
      // Mock mode: skip to training step
      setStep(4);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await createFineTuneJob({
        name: jobName,
        baseModel: selectedBase,
        loraRank: config.loraRank,
        loraAlpha: config.loraAlpha,
        learningRate: config.learningRate,
        epochs: config.epochs,
        quantization: config.quantization,
        datasetFile,
      });
      const job = await getFineTuneJob(result.id);
      setActiveJob(job);
      setStep(4);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to start training");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!activeJob || !backendLive) return;
    try {
      await cancelFineTuneJob(activeJob.id);
      setActiveJob((j) => j ? { ...j, status: "cancelled" } : j);
    } catch {
      // ignore
    }
  };

  const handleDeploy = async () => {
    if (!activeJob || !backendLive) return;
    setDeploying(true);
    try {
      await deployFineTuneJob(activeJob.id);
    } catch {
      // ignore — model may already be deployed
    } finally {
      setDeploying(false);
    }
  };

  const isStep3Next = step === 3;

  return (
    <div className="p-8 animate-fade-in">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-white mb-1">Fine-Tune Studio</h1>
          <p className="text-[13px] text-white/45 font-medium">
            Train custom LoRA adapters on your data and deploy to Ollama
            {!backendLive && <span className="ml-2 text-white/25">(offline — mock mode)</span>}
          </p>
        </div>

        {/* Job name + past jobs */}
        <div className="flex items-center gap-3">
          {step <= 3 && (
            <input
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              className="glass rounded-xl px-3 py-2 text-[12px] font-semibold text-white/70 border border-[rgba(255,255,255,0.08)] bg-transparent outline-none focus:border-[rgba(255,255,255,0.2)] transition-all duration-200 w-48"
              placeholder="Job name"
            />
          )}
          {(backendLive ? pastJobs : FINE_TUNE_JOBS).slice(0, 2).map((j) => {
            const isReal = "status" in j && typeof (j as FineTuneJobOut).progress === "number";
            const status = isReal ? (j as FineTuneJobOut).status : (j as typeof FINE_TUNE_JOBS[0]).status;
            const name = j.name;
            const progress = isReal ? (j as FineTuneJobOut).progress : (j as typeof FINE_TUNE_JOBS[0]).progress;
            return (
              <div key={j.id} className="glass rounded-2xl px-4 py-2.5 border border-[rgba(255,255,255,0.08)] text-left">
                <div className="flex items-center gap-2 mb-0.5">
                  <div className={cn("w-1.5 h-1.5 rounded-full", status === "completed" ? "status-connected" : status === "running" ? "status-warning animate-pulse-slow" : "status-error")} />
                  <span className="text-[11px] font-semibold text-white/80">{name}</span>
                </div>
                <div className="text-[9px] text-white/30">
                  {status === "running" ? `${Math.round(progress ?? 0)}% · In progress` : status === "completed" ? "Completed" : status}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="max-w-4xl mb-4 glass rounded-2xl px-4 py-3 border border-red-300/20 text-[12px] text-red-300/70 flex items-center gap-2">
          <AlertTriangle size={14} />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-white/30 hover:text-white/60"><X size={13} /></button>
        </div>
      )}

      <div className="max-w-4xl">
        <StepIndicator currentStep={step} onClick={setStep} />

        <div className="mb-8">
          {step === 1 && <Step1 selected={selectedBase} onSelect={setSelectedBase} />}
          {step === 2 && <Step2 file={datasetFile} onFile={setDatasetFile} />}
          {step === 3 && <Step3 config={config} onChange={(c) => setConfig((prev) => ({ ...prev, ...c }))} baseModel={selectedBase ?? "llama3-8b"} />}
          {step === 4 && <Step4 job={activeJob} onCancel={handleCancel} backendLive={backendLive} />}
          {step === 5 && <Step5 job={activeJob} backendLive={backendLive} onDeploy={handleDeploy} deploying={deploying} />}
        </div>

        {step < 5 && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => setStep(Math.max(1, step - 1))}
              className={cn(
                "glass rounded-xl px-5 py-2.5 text-[12px] font-semibold border transition-all duration-200",
                step === 1 ? "opacity-0 pointer-events-none" : "border-[rgba(255,255,255,0.1)] text-white/50 hover:text-white/80 hover:border-white/25"
              )}
            >
              ← Back
            </button>
            <button
              onClick={isStep3Next ? handleStartTraining : () => setStep(Math.min(5, step + 1))}
              disabled={!canNext || submitting}
              className={cn(
                "glass-md rounded-xl px-6 py-2.5 text-[12px] font-bold border transition-all duration-200 flex items-center gap-2",
                canNext && !submitting
                  ? "border-[rgba(255,255,255,0.22)] text-white hover:bg-white/10 hover:border-white/35"
                  : "border-[rgba(255,255,255,0.08)] text-white/30"
              )}
            >
              {submitting ? <RefreshCw size={13} className="animate-spin" /> : null}
              {isStep3Next ? (submitting ? "Starting..." : "Start Training") : step === 4 ? "View Deploy" : "Continue"}
              {!submitting && <ChevronRight size={13} />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
