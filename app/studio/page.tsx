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
import {useAuth} from "@/lib/auth-context";
import { InfoTip } from "@/components/ui/Tooltip";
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
import { getInstalledModels, type OllamaTag } from "@/lib/api-client";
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

function StepIndicator({ currentStep, allowed, onClick }: { currentStep: number; allowed: (n:number)=>boolean; onClick: (n: number) => void }) {
  return (
    <div className="flex items-center gap-0 mb-8">
      {STEPS.map((step, i) => (
        <div key={step.id} className="flex items-center">
          <button
            disabled={!allowed(step.id)} onClick={() => onClick(step.id)}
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

function Step1({selected,onSelect}: {selected:string|null;onSelect:(id:string)=>void}) {
  const [models,setModels] = useState<OllamaTag[]>([]);
  const [status,setStatus] = useState("Loading installed models…");
  useEffect(() => {getInstalledModels().then(result=>{setModels(result.models);setStatus(result.models.length ? "" : "No models downloaded");}).catch(()=>setStatus("Connect local Ollama in Providers to choose a base model"));},[]);
  return <div className="space-y-3"><h2 className="font-bold">Select an installed base model</h2><p>{status}</p>
    {models.map(m=><button key={m.name} disabled={!m.training_source} aria-pressed={selected===m.name} className="glass rounded-xl p-4 block disabled:opacity-50" onClick={()=>onSelect(m.name)}>
      {selected===m.name?"✓ ":""}{m.name} · {m.training_source ?? "No supported training checkpoint"}
    </button>)}<Link className="underline" href="/models/local">Manage local models</Link></div>;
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
          <p className="text-[11px] text-white/30 mb-5">Instruction/output JSONL · Max 100 MB</p>
          <input ref={inputRef} type="file" accept=".jsonl" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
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
          <div className="text-[12px] font-semibold text-white/80">Training requirements</div>
          <div className="text-[10px] text-white/35 mt-0.5">
            CUDA worker with Unsloth is required for {baseModel}. Memory requirements depend on the checkpoint and dataset.
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-white/30 mb-1">Without GPU</div>
          <div className="text-[13px] font-bold text-white/60">Training unavailable</div>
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

  const progress = job?.progress ?? 0;
  const running = job?.status === "running";
  const displayLogs = logs;
  const displayLoss = lossData;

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
  return <div className="glass rounded-xl p-6 space-y-3"><h2 className="font-bold">Execution result</h2>
    <p>{job?.config?.simulated ? "Simulation completed" : job?.status}</p><p>{job?.error_message}</p>
    <p>{job?.output_model_name ? "Registered model: "+job.output_model_name : "No deployed model recorded"}</p>
    <Link href="/models/local" className="underline">View local inventory</Link></div>;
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
  const [selectedBase, setSelectedBase] = useState<string | null>(null);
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

  type Draft = { id: number; name: string; base: string | null; file: File | null; config: TrainingConfig; step: number };
  const [draftId, setDraftId] = useState(1);
  const nextId = useRef(2);
  const fileVersion = useRef(0);
  const [parked, setParked] = useState<Draft[]>([]);
  const currentDraft = {id: draftId, name: jobName, base: selectedBase, file: datasetFile, config, step};
  const {user} = useAuth();
  const owner = user?.id ?? "guest";
  const [draftStore,setDraftStore] = useState<IDBDatabase | null>(null);
  useEffect(() => {
    let active = true;
    let database: IDBDatabase;
    const request = indexedDB.open("llmlab-studio",1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onsuccess = () => {
      database = request.result;
      if (!active) {database.close(); return;}
      const read = database.transaction("drafts").objectStore("drafts").get(owner);
      read.onsuccess = () => {
        if (!active) return;
        const drafts: Draft[] = read.result ?? [];
        const [first,...rest] = drafts;
        if (first) {
          setDraftId(first.id); setJobName(first.name); setSelectedBase(first.base);
          setDatasetFile(first.file); setConfig(first.config); setStep(first.step);
          setParked(rest); nextId.current = Math.max(...drafts.map(d=>d.id))+1;
        }
        setDraftStore(database);
      };
    };
    return () => {active=false;database?.close();};
  },[owner]);
  useEffect(() => {
    if (!draftStore) return;
    const tx = draftStore.transaction("drafts","readwrite");
    tx.objectStore("drafts").put(activeJob ? parked : [currentDraft,...parked],owner);
    tx.onerror = () => setError("Could not save drafts on this device");
  },[draftStore,owner,activeJob?.id,parked,draftId,jobName,selectedBase,datasetFile,config,step]);
  function parkCurrent() {
    if (!activeJob) setParked(items => [...items.filter(d => d.id !== draftId), currentDraft]);
    fileVersion.current++;
  }
  function openDraft(draft: Draft) {
    parkCurrent();
    setParked(items => items.filter(d => d.id !== draft.id));
    setDraftId(draft.id);
    setActiveJob(null);
    setSelectedBase(draft.base);
    setDatasetFile(draft.file);
    setConfig(draft.config);
    setJobName(draft.name);
    setStep(draft.step);
    setError(null);
  }

  useEffect(() => {
    let active=true;
    async function refresh() {
      try {const jobs=await getFineTuneJobs(); if(active){setPastJobs(jobs);setBackendLive(true);}}
      catch {if(active)setBackendLive(false);}
    }
    refresh();const timer=setInterval(refresh,4000);
    return ()=>{active=false;clearInterval(timer);};
  },[]);
  useEffect(()=>{
    const updated = pastJobs.find(j=>j.id===activeJob?.id);
    if (updated) {setActiveJob(updated); if(updated.status==="completed")setStep(5);}
  },[pastJobs,activeJob?.id]);
  const allowed = (n:number) => activeJob ? n===4 || (n===5 && activeJob.status==="completed") :
    n===1 || (!!selectedBase && (n===2 || (n===3 && !!datasetFile)));
  async function chooseDataset(file:File|null) {
    const version = ++fileVersion.current;
    setDatasetFile(null);setError(null);
    if (!file) return;
    try {
      if (!file.name.toLowerCase().endsWith(".jsonl") || file.size>100*1024*1024) throw Error();
      const rows=(await file.text()).split(/\r?\n/).filter(v=>v.trim());
      if(!rows.length || !rows.every(line=>{const r=JSON.parse(line);return typeof r.instruction==="string" && r.instruction.trim() && typeof r.output==="string" && r.output.trim();})) throw Error();
      if (version === fileVersion.current) setDatasetFile(file);
    } catch {if (version === fileVersion.current) setError("Choose a JSONL file with instruction and output text on every row (up to 100 MB).");}
  }

  const canNext =
    (step === 1 && selectedBase !== null) ||
    (step === 2 && datasetFile !== null) ||
    (step === 3 && !!selectedBase && !!datasetFile && !!jobName.trim() && backendLive) ||
    (step === 4 && activeJob?.status === "completed") ||
    step === 5;

  const handleStartTraining = async () => {
    if (!selectedBase || !datasetFile) return;
    if (!backendLive) {
      setError("Connect the backend to start a training job.");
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
            {!backendLive && <span className="ml-2 text-white/25">(backend unavailable)</span>}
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
          <button className="glass rounded-xl p-3" disabled={submitting} onClick={()=>openDraft({id:nextId.current++,name:"New fine-tune",base:null,file:null,config:{loraRank:16,loraAlpha:32,learningRate:2e-4,epochs:3,quantization:"4bit"},step:1})}>+ New run</button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 mb-5">{(activeJob ? parked : [...parked,currentDraft]).map(d => <button key={"draft-"+d.id} disabled={submitting || (!activeJob && d.id === draftId)} aria-current={!activeJob && d.id === draftId} className="glass p-4 rounded-xl text-left" onClick={()=>openDraft(d)}>
        <strong>{d.name}</strong><p className="text-xs">Draft {d.id} · Step {d.step} · {d.base ?? "Choose a base model"}</p>
      </button>)}{pastJobs.map(j=><button disabled={submitting} key={j.id} className="glass p-4 rounded-xl text-left" onClick={()=>{parkCurrent();setActiveJob(j);setStep(j.status==="completed"?5:4);setError(j.error_message);}}>
        <strong>{j.name}</strong><p className="text-xs">#{j.id} · {j.base_model} · {j.status} · {Math.round(j.progress)}%</p><time className="text-xs">{new Date(j.created_at).toLocaleString()}</time>
      </button>)}</div>
      {error && (
        <div className="max-w-4xl mb-4 glass rounded-2xl px-4 py-3 border border-red-300/20 text-[12px] text-red-300/70 flex items-center gap-2">
          <AlertTriangle size={14} />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-white/30 hover:text-white/60"><X size={13} /></button>
        </div>
      )}

      <div className="max-w-4xl">
        <StepIndicator currentStep={step} allowed={allowed} onClick={n=>{if(allowed(n))setStep(n);}} />

        <div className="mb-8">
          {step === 1 && <Step1 selected={selectedBase} onSelect={setSelectedBase} />}
          {step === 2 && <Step2 file={datasetFile} onFile={chooseDataset} />}
          {step === 3 && <Step3 config={config} onChange={(c) => setConfig((prev) => ({ ...prev, ...c }))} baseModel={selectedBase ?? "llama3-8b"} />}
          {step === 4 && <Step4 key={activeJob?.id} job={activeJob} onCancel={handleCancel} backendLive={backendLive} />}
          {step === 5 && <Step5 job={activeJob} backendLive={backendLive} onDeploy={handleDeploy} deploying={deploying} />}
        </div>

        {step < 5 && (
          <div className="flex items-center justify-between">
            <button
              disabled={!allowed(step-1)} onClick={() => setStep(step-1)}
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
