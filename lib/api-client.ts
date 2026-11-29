/**
 * Typed API client for LLM Lab backend.
 * Falls back to mock data when the backend is unreachable (Phase 2 transition).
 */

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

// ─── Token management ────────────────────────────────────────────────────────

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("llmlab_token");
}

export function setToken(token: string) {
  localStorage.setItem("llmlab_token", token);
}

export function clearToken() {
  localStorage.removeItem("llmlab_token");
}

// ─── Base fetch helper ────────────────────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init.headers ?? {}),
  };

  const res = await fetch(`${BASE}${path}`, { ...init, headers });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      // ignore
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: string
  ) {
    super(`${status}: ${detail}`);
  }
}

// ─── Health ──────────────────────────────────────────────────────────────────

export async function checkHealth(): Promise<boolean> {
  try {
    await fetch(`${BASE.replace("/api", "")}/health`);
    return true;
  } catch {
    return false;
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface UserResponse {
  id: number;
  email: string;
  display_name: string | null;
  organization: string | null;
  is_active: boolean;
}

export async function register(
  email: string,
  password: string,
  displayName?: string,
  organization?: string
): Promise<TokenResponse> {
  const data = await apiFetch<TokenResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, display_name: displayName, organization }),
  });
  setToken(data.access_token);
  return data;
}

export async function login(email: string, password: string): Promise<TokenResponse> {
  const data = await apiFetch<TokenResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setToken(data.access_token);
  return data;
}

export async function getMe(): Promise<UserResponse> {
  return apiFetch<UserResponse>("/auth/me");
}

// ─── Providers ────────────────────────────────────────────────────────────────

export interface ProviderOut {
  id: number;
  slug: string;
  display_name: string;
  description: string | null;
  icon: string | null;
  base_url: string | null;
  model_count: number;
  is_configured: boolean;
  is_valid: boolean;
  last_validated_at: string | null;
}

export async function getProviders(): Promise<ProviderOut[]> {
  return apiFetch<ProviderOut[]>("/providers");
}

export async function configureProvider(
  slug: string,
  apiKey: string,
  baseUrlOverride?: string
): Promise<{ message: string; is_valid: boolean }> {
  return apiFetch(`/providers/${slug}/configure`, {
    method: "POST",
    body: JSON.stringify({ api_key: apiKey, base_url_override: baseUrlOverride }),
  });
}

export async function validateProviderKey(
  slug: string
): Promise<{ is_valid: boolean; message: string; model_count: number | null }> {
  return apiFetch(`/providers/${slug}/validate`, { method: "POST" });
}

export async function revokeProviderKey(slug: string): Promise<void> {
  return apiFetch(`/providers/${slug}/key`, { method: "DELETE" });
}

// ─── Models ───────────────────────────────────────────────────────────────────

export interface ModelOut {
  id: number;
  provider_id: number;
  provider_slug: string;
  model_id: string;
  display_name: string;
  context_length: number | null;
  max_output_tokens: number | null;
  cost_input_per_1k: number;
  cost_output_per_1k: number;
  training_cutoff: string | null;
  modality: string;
  supports_streaming: boolean;
  supports_function_calling: boolean;
  supports_vision: boolean;
  tags: string[];
  benchmarks: Record<string, number>;
}

export async function getModels(params?: {
  provider?: string;
  search?: string;
  free_only?: boolean;
}): Promise<ModelOut[]> {
  const qs = new URLSearchParams();
  if (params?.provider) qs.set("provider", params.provider);
  if (params?.search) qs.set("search", params.search);
  if (params?.free_only) qs.set("free_only", "true");
  return apiFetch<ModelOut[]>(`/models?${qs}`);
}

// ─── Sessions ─────────────────────────────────────────────────────────────────

export interface SessionOut {
  id: number;
  name: string;
  notes: string | null;
  model_ids: string[];
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface SessionDetail extends SessionOut {
  messages: MessageOut[];
}

export interface MessageOut {
  id: number;
  role: string;
  content: string;
  model_id: string | null;
  created_at: string;
}

export async function getSessions(): Promise<SessionOut[]> {
  return apiFetch<SessionOut[]>("/sessions");
}

export async function createSession(
  name: string,
  modelIds: string[] = []
): Promise<SessionOut> {
  return apiFetch<SessionOut>("/sessions", {
    method: "POST",
    body: JSON.stringify({ name, model_ids: modelIds }),
  });
}

export async function getSession(id: number): Promise<SessionDetail> {
  return apiFetch<SessionDetail>(`/sessions/${id}`);
}

export async function updateSession(
  id: number,
  update: { name?: string; notes?: string; model_ids?: string[] }
): Promise<SessionOut> {
  return apiFetch<SessionOut>(`/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(update),
  });
}

export async function deleteSession(id: number): Promise<void> {
  return apiFetch(`/sessions/${id}`, { method: "DELETE" });
}

// ─── Chat (streaming) ─────────────────────────────────────────────────────────

export interface ChatStreamOptions {
  sessionId?: number;
  modelId: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  signal?: AbortSignal;
  onDelta: (delta: string) => void;
  onDone: (meta: { input_tokens: number; output_tokens: number; latency_ms: number }) => void;
  onError?: (err: Error) => void;
}

export async function streamChat(opts: ChatStreamOptions): Promise<void> {
  const token = getToken();
  const res = await fetch(`${BASE}/chat/stream`, {
    method: "POST",
    signal: opts.signal,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      session_id: opts.sessionId,
      model_id: opts.modelId,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 2048,
      top_p: opts.topP ?? 0.95,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    opts.onError?.(new Error(`Chat stream failed: ${res.status}`));
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const text = decoder.decode(value);
    for (const line of text.split("\n")) {
      if (!line.startsWith("data: ")) continue;
      try {
        const data = JSON.parse(line.slice(6));
        if (data.delta) opts.onDelta(data.delta);
        if (data.done) opts.onDone(data);
      } catch {
        // ignore partial chunks
      }
    }
  }
}

// ─── Traces ───────────────────────────────────────────────────────────────────

export interface TraceOut {
  id: number;
  model_id: string;
  provider_slug: string;
  prompt_text: string | null;
  input_tokens: number;
  output_tokens: number;
  latency_ms: number;
  cost_usd: number;
  langfuse_trace_id: string | null;
  created_at: string;
}

export interface TraceSummary {
  total_requests: number;
  avg_latency_ms: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_cost_usd: number;
}

export async function getTraces(params?: { limit?: number; model_id?: string }): Promise<TraceOut[]> {
  const qs = new URLSearchParams();
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.model_id) qs.set("model_id", params.model_id);
  return apiFetch<TraceOut[]>(`/traces?${qs}`);
}

export async function getTraceSummary(): Promise<TraceSummary> {
  return apiFetch<TraceSummary>("/traces/summary");
}

export async function createRating(
  messageId: number,
  score: number,
  tags: string[] = [],
  notes?: string
): Promise<void> {
  return apiFetch("/traces/ratings", {
    method: "POST",
    body: JSON.stringify({ message_id: messageId, score, tags, notes }),
  });
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  active_providers: number;
  total_providers: number;
  total_models: number;
  sessions_today: number;
  total_sessions: number;
  cost_today_usd: number;
  cost_yesterday_usd: number;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  return apiFetch<DashboardStats>("/dashboard/stats");
}

export interface TimeseriesPoint {
  time: string;
  latency: number;
  tokens: number;
  cost: number;
  requests: number;
}

export async function getTraceTimeseries(hours = 24): Promise<TimeseriesPoint[]> {
  return apiFetch<TimeseriesPoint[]>(`/traces/timeseries?hours=${hours}`);
}

// ─── Fine-tune jobs ───────────────────────────────────────────────────────────

export interface FineTuneJobOut {
  id: number;
  name: string;
  base_model: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  progress: number;
  dataset_row_count: number | null;
  output_model_name: string | null;
  final_loss: number | null;
  error_message: string | null;
  config: {
    lora_rank: number;
    lora_alpha: number;
    learning_rate: number;
    epochs: number;
    quantization: string;
  };
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export async function getFineTuneJobs(): Promise<FineTuneJobOut[]> {
  return apiFetch<FineTuneJobOut[]>("/fine-tune/jobs");
}

export async function getFineTuneJob(id: number): Promise<FineTuneJobOut> {
  return apiFetch<FineTuneJobOut>(`/fine-tune/jobs/${id}`);
}

export async function createFineTuneJob(params: {
  name: string;
  baseModel: string;
  loraRank: number;
  loraAlpha: number;
  learningRate: number;
  epochs: number;
  quantization: string;
  datasetFile: File;
}): Promise<{ id: number; status: string; message: string }> {
  const token = getToken();
  const form = new FormData();
  form.append("name", params.name);
  form.append("base_model", params.baseModel);
  form.append("lora_rank", String(params.loraRank));
  form.append("lora_alpha", String(params.loraAlpha));
  form.append("learning_rate", String(params.learningRate));
  form.append("epochs", String(params.epochs));
  form.append("quantization", params.quantization);
  form.append("dataset", params.datasetFile);

  const res = await fetch(`${BASE}/fine-tune/jobs`, {
    method: "POST",
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: form,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.detail ?? res.statusText);
  }
  return res.json();
}

export async function cancelFineTuneJob(id: number): Promise<void> {
  return apiFetch(`/fine-tune/jobs/${id}`, { method: "DELETE" });
}

export async function deployFineTuneJob(id: number): Promise<{ model_name: string; message: string }> {
  return apiFetch(`/fine-tune/jobs/${id}/deploy`, { method: "POST" });
}

export function streamJobLogs(
  jobId: number,
  onLine: (line: string) => void,
  onDone: () => void,
  signal?: AbortSignal
): void {
  const token = getToken();
  fetch(`${BASE}/fine-tune/jobs/${jobId}/logs/stream`, {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    signal,
  }).then(async (res) => {
    if (!res.body) { onDone(); return; }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const text = decoder.decode(value);
      for (const line of text.split("\n")) {
        if (line.startsWith("data: ")) {
          const content = line.slice(6);
          if (content.startsWith("[DONE")) { onDone(); return; }
          if (content.trim()) onLine(content);
        }
      }
    }
    onDone();
  }).catch(() => onDone());
}

// ─── Catalogue sync ───────────────────────────────────────────────────────────

export async function syncCatalogue(providerSlug?: string): Promise<Record<string, number>> {
  const qs = providerSlug ? `?provider_slug=${providerSlug}` : "";
  return apiFetch<Record<string, number>>(`/catalogue/sync${qs}`, { method: "POST" });
}

// ─── Ollama proxy ─────────────────────────────────────────────────────────────

export interface OllamaModel {
  name: string;
  size: number;
  digest: string;
  details?: { parameter_size?: string; quantization_level?: string };
}

export async function listOllamaModels(): Promise<{ models: OllamaModel[] }> {
  return apiFetch<{ models: OllamaModel[] }>("/ollama/models");
}

export async function deleteOllamaModel(name: string): Promise<void> {
  return apiFetch(`/ollama/models/${encodeURIComponent(name)}`, { method: "DELETE" });
}

// ─── Prompts ──────────────────────────────────────────────────────────────────

export interface PromptOut { id: number; title: string; category: string; body: string; tags: string[]; created_at: string; }
export async function getPrompts(): Promise<PromptOut[]> { return apiFetch<PromptOut[]>("/prompts"); }
export async function createPrompt(data: { title: string; category: string; body: string; tags?: string[] }): Promise<PromptOut> { return apiFetch<PromptOut>("/prompts", { method: "POST", body: JSON.stringify(data) }); }
export async function updatePrompt(id: number, data: Partial<{ title: string; category: string; body: string; tags: string[] }>): Promise<PromptOut> { return apiFetch<PromptOut>(`/prompts/${id}`, { method: "PATCH", body: JSON.stringify(data) }); }
export async function deletePrompt(id: number): Promise<void> { return apiFetch(`/prompts/${id}`, { method: "DELETE" }); }

// ─── RAG ──────────────────────────────────────────────────────────────────────

export interface KnowledgeBaseOut { id: number; name: string; description: string | null; embedding_model: string; document_count: number; created_at: string; }
export interface DocumentOut { id: number; filename: string; size_bytes: number; status: string; chunk_count: number | null; error_message: string | null; created_at: string; }
export async function getKnowledgeBases(): Promise<KnowledgeBaseOut[]> { return apiFetch<KnowledgeBaseOut[]>("/rag/knowledge-bases"); }
export async function createKnowledgeBase(data: { name: string; description?: string; embedding_model: string }): Promise<KnowledgeBaseOut> { return apiFetch<KnowledgeBaseOut>("/rag/knowledge-bases", { method: "POST", body: JSON.stringify(data) }); }
export async function deleteKnowledgeBase(id: number): Promise<void> { return apiFetch(`/rag/knowledge-bases/${id}`, { method: "DELETE" }); }
export async function uploadDocument(kbId: number, file: File): Promise<DocumentOut> {
  const token = getToken();
  const form = new FormData(); form.append("file", file);
  const res = await fetch(`${BASE}/rag/knowledge-bases/${kbId}/documents`, { method: "POST", headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: form });
  if (!res.ok) { const b = await res.json().catch(() => ({})); throw new ApiError(res.status, b.detail ?? res.statusText); }
  return res.json();
}
export async function deleteDocument(kbId: number, docId: number): Promise<void> { return apiFetch(`/rag/knowledge-bases/${kbId}/documents/${docId}`, { method: "DELETE" }); }
