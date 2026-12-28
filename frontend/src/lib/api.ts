import type {
  AlgorithmDetail,
  AlgorithmSummary,
  AlgorithmVerifyResult,
  CircuitIR,
  ImpactMetrics,
  ImpactScenario,
  ImpactSolveResult,
  InstructorAnalytics,
  LessonDetail,
  LessonSummary,
  MentorLanguage,
  MentorResponse,
  NoiseConfig,
  OptimizationResult,
  PassportData,
  ReferencesPayload,
  SavedCircuit,
  SimulationResult,
  UserProfile,
} from "./types";

const rawApiBase = process.env.NEXT_PUBLIC_API_URL;
const API_BASE =
  rawApiBase === "" || rawApiBase === "same-origin"
    ? ""
    : rawApiBase !== undefined
    ? rawApiBase.replace(/\/+$/, "")
    : "http://localhost:8000";

// Only non-sensitive display profile is cached client-side.
// Authentication relies on the backend's HttpOnly SameSite=Lax session cookie (no JWT in localStorage).
const USER_KEY = "qlearn_user_profile";

export function getStoredUser(): UserProfile | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function saveAuth(_token: string | undefined, user: UserProfile): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event("qlearn-auth-changed"));
}

export function clearAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event("qlearn-auth-changed"));
}

export class ApiError extends Error {
  status: number;
  errorCode?: string;
  qtExplanation?: string;
  line?: number | null;
  constructor(message: string, status: number, opts?: { errorCode?: string; qtExplanation?: string; line?: number | null }) {
    super(message);
    this.status = status;
    this.errorCode = opts?.errorCode;
    this.qtExplanation = opts?.qtExplanation;
    this.line = opts?.line;
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}, timeoutMs = 25000): Promise<T> {
  const controller = new AbortController();
  const callerSignal = options.signal;
  let timedOut = false;
  let callerAborted = false;
  const onCallerAbort = () => {
    callerAborted = true;
    controller.abort();
  };
  if (callerSignal) {
    if (callerSignal.aborted) {
      throw new ApiError("Request cancelled.", 0, { errorCode: "USER_ABORTED" });
    }
    callerSignal.addEventListener("abort", onCallerAbort, { once: true });
  }
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  const method = (options.method || "GET").toUpperCase();
  const maxAttempts = method === "GET" ? 2 : 1;
  let res: Response | null = null;

  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        res = await fetch(`${API_BASE}${path}`, {
          ...options,
          headers,
          credentials: "include",
          signal: controller.signal,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          if (callerAborted && !timedOut) {
            throw new ApiError("Request cancelled.", 0, { errorCode: "USER_ABORTED" });
          }
          throw new ApiError("Request timed out. Please retry.", 408, { errorCode: "TIMEOUT" });
        }
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          continue;
        }
        throw new ApiError("Unable to reach QLearn AI backend. Check your connection.", 0, { errorCode: "NETWORK_ERROR" });
      }
      if (attempt < maxAttempts && (res.status === 502 || res.status === 503 || res.status === 530)) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        continue;
      }
      break;
    }
  } finally {
    clearTimeout(timer);
    if (callerSignal) {
      callerSignal.removeEventListener("abort", onCallerAbort);
    }
  }

  if (!res) {
    throw new ApiError("Unable to reach QLearn AI backend. Check your connection.", 0, { errorCode: "NETWORK_ERROR" });
  }

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    let errorCode: string | undefined;
    let qtExplanation: string | undefined;
    let line: number | null | undefined;
    try {
      const errBody = await res.json();
      errorCode = errBody.error_code;
      if (errBody.diagnostics && typeof errBody.diagnostics === "object") {
        line = errBody.diagnostics.line;
        qtExplanation = errBody.diagnostics.qt_explanation;
        msg = line ? `Line ${line}: ${errBody.diagnostics.message}` : errBody.diagnostics.message;
      } else if (typeof errBody.detail === "string") {
        msg = errBody.detail;
      } else if (errBody.detail && typeof errBody.detail.message === "string") {
        line = errBody.detail.line;
        qtExplanation = errBody.detail.qt_explanation;
        msg = line ? `Line ${line}: ${errBody.detail.message}` : errBody.detail.message;
      }
    } catch {
      // ignore json parse error
    }
    if (res.status === 401 && !path.startsWith("/api/v1/auth/login") && !path.startsWith("/api/v1/auth/register")) {
      clearAuth();
    }
    throw new ApiError(msg, res.status, { errorCode, qtExplanation, line });
  }
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new ApiError("Backend returned an unexpected non-JSON response.", res.status || 502, {
      errorCode: "INVALID_RESPONSE",
    });
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError("Backend returned malformed JSON.", res.status || 502, {
      errorCode: "INVALID_RESPONSE",
    });
  }
}

export const api = {
  health: () =>
    apiFetch<{
      status: string;
      qiskit_version: string;
      qiskit_aer_version: string;
      database_connected: boolean;
      llm_mode: string;
      sdk_adapters: { name: string; status: string }[];
    }>("/health"),

  getReferences: () => apiFetch<ReferencesPayload>("/api/v1/meta/references"),

  register: (body: { email: string; full_name: string; password: string; learner_level: string }) =>
    apiFetch<{ access_token: string; user: UserProfile }>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    apiFetch<{ access_token: string; user: UserProfile }>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  logout: () => apiFetch<{ status: string }>("/api/v1/auth/logout", { method: "POST" }),

  getMe: () => apiFetch<{ user: UserProfile }>("/api/v1/auth/me"),
  updateMe: (body: {
    full_name?: string;
    learner_level?: "beginner" | "intermediate" | "advanced";
    public_passport_enabled?: boolean;
  }) =>
    apiFetch<{ user: UserProfile }>("/api/v1/auth/me", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  getLessons: () => apiFetch<{ lessons: LessonSummary[] }>("/api/v1/lessons"),
  getLesson: (slug: string) => apiFetch<LessonDetail>(`/api/v1/lessons/${slug}`),
  submitKnowledgeCheck: (slug: string, selected_index: number) =>
    apiFetch<{ lesson_slug: string; correct: boolean; correct_index: number; explanation: string }>(
      `/api/v1/lessons/${slug}/knowledge-check`,
      { method: "POST", body: JSON.stringify({ selected_index }) }
    ),

  simulate: (
    circuit: CircuitIR,
    shots = 1024,
    seed?: number,
    include_steps = false,
    noise_config?: NoiseConfig,
    signal?: AbortSignal
  ) =>
    apiFetch<{ simulation_id: string; circuit: CircuitIR; result: SimulationResult }>(
      "/api/v1/simulations",
      {
        method: "POST",
        signal,
        body: JSON.stringify({
          circuit,
          shots,
          seed: seed ?? null,
          include_steps,
          noise_config: noise_config ?? null,
        }),
      }
    ),
  listSimulations: (limit = 10) =>
    apiFetch<{
      simulations: {
        simulation_id: string;
        qubits: number;
        gate_count: number;
        shots: number;
        runtime_ms: number;
        created_at: string | null;
      }[];
    }>(`/api/v1/simulations?limit=${limit}`),
  getSimulation: (id: string) =>
    apiFetch<{ simulation_id: string; circuit: CircuitIR; shots: number; result: SimulationResult }>(
      `/api/v1/simulations/${id}`
    ),

  getCircuits: () => apiFetch<{ circuits: SavedCircuit[] }>("/api/v1/circuits"),
  getCircuit: (id: string) => apiFetch<SavedCircuit>(`/api/v1/circuits/${id}`),
  saveCircuit: (body: { name: string; description: string; circuit_ir: CircuitIR; tags?: string[] }) =>
    apiFetch<SavedCircuit>("/api/v1/circuits", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateCircuit: (id: string, body: { name?: string; description?: string; circuit_ir?: CircuitIR; tags?: string[] }) =>
    apiFetch<SavedCircuit>(`/api/v1/circuits/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteCircuit: (id: string) =>
    apiFetch<{ status: string }>(`/api/v1/circuits/${id}`, { method: "DELETE" }),

  parseCode: (code: string, run_simulation = false, shots = 1024, include_steps = false) =>
    apiFetch<{
      valid: boolean;
      circuit_ir: CircuitIR;
      warnings: string[];
      environment_notice: string;
      simulation?: SimulationResult;
      simulation_id?: string;
    }>("/api/v1/code/parse", {
      method: "POST",
      body: JSON.stringify({ code, run_simulation, shots, include_steps }),
    }),

  getAlgorithms: () => apiFetch<{ algorithms: AlgorithmSummary[] }>("/api/v1/algorithms"),
  getAlgorithm: (slug: string) => apiFetch<AlgorithmDetail>(`/api/v1/algorithms/${slug}`),
  verifyAlgorithm: (slug: string, shots = 1024, seed = 42) =>
    apiFetch<AlgorithmVerifyResult>(`/api/v1/algorithms/${slug}/verify`, {
      method: "POST",
      body: JSON.stringify({ shots, seed }),
    }),
  optimizeAlgorithm: (
    slug: string,
    body: {
      initial_gamma?: number;
      initial_beta?: number;
      initial_theta?: number;
      max_iter?: number;
      hamiltonian_mode?: "didactic" | "h2_sto3g";
    } = {}
  ) =>
    apiFetch<OptimizationResult>(`/api/v1/algorithms/${slug}/optimize`, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  askMentor: (body: {
    question: string;
    learner_level?: string;
    lesson_slug?: string;
    circuit_ir?: CircuitIR;
    simulation_id?: string;
    run_if_missing?: boolean;
    language?: MentorLanguage;
  }) =>
    apiFetch<MentorResponse>("/api/v1/mentor/chat", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getMentorHistory: (limit = 15) =>
    apiFetch<{
      history: {
        id: string;
        question: string;
        response: string;
        mode: string;
        created_at: string | null;
      }[];
    }>(`/api/v1/mentor/history?limit=${limit}`),
  clearMentorHistory: () =>
    apiFetch<{ status: string; deleted_count: number }>("/api/v1/mentor/history", { method: "DELETE" }),

  getProgress: () =>
    apiFetch<{
      user: UserProfile;
      summary: {
        lessons_completed: number;
        total_lessons: number;
        completion_percentage: number;
        saved_circuits: number;
        quizzes_taken: number;
        average_quiz_score: number | null;
        challenges_passed: number;
        total_challenges: number;
      };
      lesson_progress: { lesson_slug: string; status: string; knowledge_check_passed: boolean }[];
      recent_quiz_attempts: { id: string; quiz_slug: string; score: number; total_questions: number; percentage: number }[];
      recommendations: { type: string; title: string; href: string; reason: string }[];
    }>("/api/v1/progress"),

  updateProgress: (body: { lesson_slug: string; status: string; learner_level?: string }) =>
    apiFetch<{ lesson_slug: string; status: string; knowledge_check_passed: boolean }>("/api/v1/progress", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  getQuizzes: () =>
    apiFetch<{
      quizzes: {
        id: string;
        slug: string;
        title: string;
        topic: string;
        difficulty: string;
        description: string;
        questions: { id: string; prompt: string; options: string[] }[];
      }[];
    }>("/api/v1/quizzes"),

  submitQuiz: (slug: string, answers: Record<string, number>) =>
    apiFetch<{
      attempt_id: string;
      quiz_slug: string;
      score: number;
      total_questions: number;
      percentage: number;
      feedback: { question_id: string; correct: boolean; correct_index: number; explanation: string }[];
    }>(`/api/v1/quizzes/${slug}/attempts`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    }),

  getChallenges: () =>
    apiFetch<{
      challenges: {
        id: string;
        slug: string;
        title: string;
        difficulty: string;
        topic: string;
        description: string;
        required_qubits: number;
        target_probabilities: Record<string, number>;
        hint: string;
      }[];
    }>("/api/v1/challenges"),

  submitChallenge: (slug: string, circuit_ir: CircuitIR) =>
    apiFetch<{
      attempt_id: string;
      challenge_slug: string;
      passed: boolean;
      feedback: string;
      actual_probabilities: Record<string, number>;
      fidelity?: number | null;
    }>(`/api/v1/challenges/${slug}/attempts`, {
      method: "POST",
      body: JSON.stringify({ circuit_ir }),
    }),

  // Hult Prize Final Prototype Endpoints
  getImpactCases: () => apiFetch<{ scenarios: ImpactScenario[] }>("/api/v1/impact-cases"),
  solveImpactCase: (slug: string, body: { depth_p?: number; max_iter?: number } = {}) =>
    apiFetch<ImpactSolveResult>(`/api/v1/impact-cases/${slug}/solve`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getImpactMetrics: () => apiFetch<ImpactMetrics>("/api/v1/impact/metrics"),
  getPassport: (userId: string) => apiFetch<PassportData>(`/api/v1/passport/${userId}`),
  verifyPassport: (userId: string, digest?: string) =>
    apiFetch<{
      user_id: string;
      valid: boolean;
      digest: string;
      provided_digest_checked: boolean;
      algorithm: string;
      verified_at: string;
    }>(`/api/v1/passport/${userId}/verify${digest ? `?digest=${encodeURIComponent(digest)}` : ""}`),
  getInstructorAnalytics: () => apiFetch<InstructorAnalytics>("/api/v1/instructor/analytics"),
  getInstructorExportCsvUrl: () => `${API_BASE}/api/v1/instructor/export.csv`,
};
