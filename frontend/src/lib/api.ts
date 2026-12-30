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
    if (
      res.status === 401 &&
      !path.startsWith("/api/v1/auth/login") &&
      !path.startsWith("/api/v1/auth/register") &&
      !path.startsWith("/api/v1/auth/admin/login")
    ) {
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

  register: (body: { email: string; full_name: string; password: string; learner_level: string; website?: string }) =>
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

  askMentor: (
    body: {
      question: string;
      learner_level?: string;
      lesson_slug?: string;
      circuit_ir?: CircuitIR;
      simulation_id?: string;
      run_if_missing?: boolean;
      language?: MentorLanguage;
    },
    signal?: AbortSignal
  ) =>
    apiFetch<MentorResponse>(
      "/api/v1/mentor/chat",
      {
        method: "POST",
        signal,
        body: JSON.stringify(body),
      },
      35000
    ),
  streamMentor: async (
    body: {
      question: string;
      learner_level?: string;
      lesson_slug?: string;
      circuit_ir?: CircuitIR;
      simulation_id?: string;
      run_if_missing?: boolean;
      language?: MentorLanguage;
    },
    handlers: {
      signal?: AbortSignal;
      onMeta?: (meta: { mode: string; mode_label: string }) => void;
      onDelta?: (chunk: string) => void;
      onDone: (res: MentorResponse) => void;
    }
  ): Promise<void> => {
    const controller = new AbortController();
    let timedOut = false;
    let callerAborted = false;
    const onCallerAbort = () => {
      callerAborted = true;
      controller.abort();
    };
    if (handlers.signal) {
      if (handlers.signal.aborted) {
        throw new ApiError("Request cancelled.", 0, { errorCode: "USER_ABORTED" });
      }
      handlers.signal.addEventListener("abort", onCallerAbort, { once: true });
    }
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 35000);
    try {
      const res = await fetch(`${API_BASE}/api/v1/mentor/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        credentials: "include",
        signal: controller.signal,
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        let msg = `Request failed (${res.status})`;
        try {
          const j = await res.json();
          if (typeof j?.detail === "string") msg = j.detail;
        } catch {
          // ignore parse error
        }
        throw new ApiError(msg, res.status);
      }
      const ctype = res.headers.get("content-type") || "";
      if (!res.body || !ctype.includes("text/event-stream")) {
        throw new ApiError("Streaming unavailable.", 502, { errorCode: "STREAM_UNSUPPORTED" });
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let gotDone = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? "";
        for (const block of blocks) {
          let eventType = "message";
          const dataLines: string[] = [];
          for (const rawLine of block.split(/\r?\n/)) {
            if (rawLine.startsWith("event:")) {
              eventType = rawLine.slice(6).trim();
            } else if (rawLine.startsWith("data:")) {
              dataLines.push(rawLine.slice(5).trim());
            }
          }
          if (dataLines.length === 0) continue;
          const payloadStr = dataLines.join("\n");
          let parsed: unknown;
          try {
            parsed = JSON.parse(payloadStr);
          } catch {
            continue;
          }
          if (eventType === "meta" && handlers.onMeta && parsed && typeof parsed === "object") {
            handlers.onMeta(parsed as { mode: string; mode_label: string });
          } else if (eventType === "delta" && handlers.onDelta && typeof parsed === "string") {
            handlers.onDelta(parsed);
          } else if (eventType === "done" && parsed && typeof parsed === "object") {
            gotDone = true;
            handlers.onDone(parsed as MentorResponse);
          } else if (eventType === "error") {
            const detail =
              parsed && typeof parsed === "object" && "detail" in parsed
                ? String((parsed as { detail: unknown }).detail)
                : "Streaming interrupted.";
            throw new ApiError(detail, 502, { errorCode: "STREAM_ERROR" });
          }
        }
      }
      if (!gotDone) {
        throw new ApiError("Stream closed before completion.", 502, { errorCode: "STREAM_INCOMPLETE" });
      }
    } catch (err) {
      if (err instanceof ApiError) throw err;
      if (err instanceof DOMException && err.name === "AbortError") {
        if (callerAborted && !timedOut) {
          throw new ApiError("Request cancelled.", 0, { errorCode: "USER_ABORTED" });
        }
        throw new ApiError("Request timed out. Please retry.", 408, { errorCode: "TIMEOUT" });
      }
      throw new ApiError("Unable to reach QLearn AI backend. Check your connection.", 0, {
        errorCode: "NETWORK_ERROR",
      });
    } finally {
      clearTimeout(timer);
      if (handlers.signal) {
        handlers.signal.removeEventListener("abort", onCallerAbort);
      }
    }
  },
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
  verifyPassport: (userId: string, digest: string) =>
    apiFetch<{
      user_id: string;
      valid: boolean;
      provided_digest_checked: boolean;
      algorithm: string;
      verified_at: string;
    }>(`/api/v1/passport/${userId}/verify?digest=${encodeURIComponent(digest)}`),
  getInstructorAnalytics: () => apiFetch<InstructorAnalytics>("/api/v1/instructor/analytics"),

  // V2 Auth, Recovery, OAuth, Heartbeat, Support, Requests, Announcements, Analytics & Admin
  sendHeartbeat: () => apiFetch<{ status: string; last_active_at: string }>("/api/v1/auth/heartbeat", { method: "POST" }),
  forgotPassword: (body: { email: string; website?: string }) =>
    apiFetch<{ message: string }>("/api/v1/auth/forgot-password", { method: "POST", body: JSON.stringify(body) }),
  resetPassword: (body: { email: string; code: string; new_password: string }) =>
    apiFetch<{ status: string; message: string }>("/api/v1/auth/reset-password", { method: "POST", body: JSON.stringify(body) }),
  getOAuthProviders: () =>
    apiFetch<{ google: boolean; github: boolean; email_recovery: boolean }>("/api/v1/auth/oauth/providers"),
  adminLogin: (body: { email: string; password: string; totp_code?: string }) =>
    apiFetch<{ access_token: string; user: UserProfile }>("/api/v1/auth/admin/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  adminMfaSetup: (body: { current_password: string; current_totp_code?: string }) =>
    apiFetch<{ secret: string; otpauth_uri: string }>("/api/v1/auth/admin/mfa/setup", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  adminMfaEnable: (totp_code: string) =>
    apiFetch<{ totp_enabled: boolean }>("/api/v1/auth/admin/mfa/enable", {
      method: "POST",
      body: JSON.stringify({ totp_code }),
    }),
  submitSupport: (body: { name: string; email: string; category: string; subject: string; message: string; website?: string }) =>
    apiFetch<{ status: string; ticket_ref: string; message: string }>("/api/v1/support", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getMySupportTickets: () =>
    apiFetch<{
      tickets: {
        id: string;
        ref: string;
        category: string;
        subject: string;
        message: string;
        status: string;
        created_at: string | null;
        updated_at: string | null;
      }[];
    }>("/api/v1/support/mine"),
  submitRequest: (body: {
    requester_name: string;
    requester_email: string;
    request_type: string;
    subject: string;
    details: string;
    priority?: string;
    website?: string;
  }) =>
    apiFetch<{ status: string; request_ref: string; message: string }>("/api/v1/requests", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getMyRequests: () =>
    apiFetch<{
      requests: {
        id: string;
        ref: string;
        request_type: string;
        subject: string;
        details: string;
        status: string;
        priority: string;
        created_at: string | null;
        updated_at: string | null;
        history: { id: string; from_status: string | null; to_status: string; note: string; created_at: string | null }[];
      }[];
    }>("/api/v1/requests/mine"),
  getAnnouncements: () =>
    apiFetch<{
      announcements: { id: string; title: string; content: string; category: string; priority: number; published_at: string | null; expires_at: string | null }[];
    }>("/api/v1/announcements"),
  trackAnalytics: (event_name: string, path: string, properties: Record<string, string | number | boolean | null> = {}) =>
    apiFetch<{ accepted: boolean }>("/api/v1/analytics/event", {
      method: "POST",
      body: JSON.stringify({ event_name, path, properties }),
    }),

  // Admin Governance API (requires role === "admin")
  adminOverview: () =>
    apiFetch<{
      measured_at: string;
      data_source: string;
      counts: {
        total_users: number;
        students: number;
        faculty_total: number;
        faculty_verified: number;
        online_now: number;
        recently_active: number;
        pending_requests: number;
        open_support_tickets: number;
        published_announcements: number;
      };
      recent_audit: { id: string; actor_email: string; action: string; target_type: string; target_id: string | null; outcome: string; created_at: string | null }[];
    }>("/api/v1/admin/overview"),
  adminUsers: (params?: { q?: string; role?: string; account_status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.role) qs.set("role", params.role);
    if (params?.account_status) qs.set("account_status", params.account_status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<{
      total: number;
      users: {
        id: string;
        email: string;
        full_name: string;
        role: string;
        learner_level: string;
        account_status: string;
        faculty_verified: boolean;
        faculty_flagged: boolean;
        presence: "online" | "recently_active" | "offline";
        last_active_at: string | null;
        created_at: string | null;
        activity_summary: { lessons_completed: number; quiz_attempts: number; challenges_passed: number; saved_circuits: number };
      }[];
    }>(`/api/v1/admin/users${suffix}`);
  },
  adminUpdateUser: (id: string, body: { role?: string; account_status?: string; faculty_verified?: boolean; faculty_flagged?: boolean }) =>
    apiFetch<{ user: Record<string, unknown> }>(`/api/v1/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  adminFaculty: () =>
    apiFetch<{
      faculty: {
        id: string;
        email: string;
        full_name: string;
        account_status: string;
        faculty_verified: boolean;
        faculty_flagged: boolean;
        duplicate_name_warning: boolean;
        presence: "online" | "recently_active" | "offline";
        last_active_at: string | null;
        created_at: string | null;
      }[];
    }>("/api/v1/admin/faculty"),
  adminRequests: (params?: { q?: string; status?: string; request_type?: string; sort?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.status) qs.set("status", params.status);
    if (params?.request_type) qs.set("request_type", params.request_type);
    if (params?.sort) qs.set("sort", params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<{
      total: number;
      requests: {
        id: string;
        ref: string;
        requester_name: string;
        requester_email: string;
        request_type: string;
        subject: string;
        details: string;
        status: string;
        priority: string;
        assigned_admin_id: string | null;
        internal_notes: string;
        created_at: string | null;
        updated_at: string | null;
      }[];
    }>(`/api/v1/admin/requests${suffix}`);
  },
  adminRequestDetail: (id: string) =>
    apiFetch<{
      request: {
        id: string;
        ref: string;
        requester_name: string;
        requester_email: string;
        request_type: string;
        subject: string;
        details: string;
        status: string;
        priority: string;
        assigned_admin_id?: string | null;
        internal_notes: string;
        created_at: string | null;
      };
      history: { id: string; actor_user_id: string | null; from_status: string | null; to_status: string; note: string; created_at: string | null }[];
    }>(`/api/v1/admin/requests/${id}`),
  adminUpdateRequest: (
    id: string,
    body: { status?: string; priority?: string; assigned_admin_id?: string; internal_notes?: string; history_note?: string }
  ) =>
    apiFetch<{ status: string; new_status: string }>(`/api/v1/admin/requests/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  adminSupport: (status?: string) =>
    apiFetch<{
      total: number;
      tickets: {
        id: string;
        ref: string;
        name: string;
        email: string;
        category: string;
        subject: string;
        message: string;
        status: string;
        internal_notes: string;
        created_at: string | null;
      }[];
    }>(`/api/v1/admin/support${status ? `?status=${encodeURIComponent(status)}` : ""}`),
  adminUpdateSupport: (id: string, body: { status?: string; internal_notes?: string }) =>
    apiFetch<{ status: string; new_status: string }>(`/api/v1/admin/support/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  adminAnnouncements: () =>
    apiFetch<{
      announcements: {
        id: string;
        title: string;
        content: string;
        category: string;
        priority: number;
        status: string;
        published_at: string | null;
        scheduled_for: string | null;
        expires_at: string | null;
        created_at: string | null;
      }[];
    }>("/api/v1/admin/announcements"),
  adminCreateAnnouncement: (body: {
    title: string;
    content: string;
    category: string;
    priority: number;
    status: string;
    scheduled_for?: string;
    expires_at?: string;
  }) => apiFetch<{ id: string; status: string }>("/api/v1/admin/announcements", { method: "POST", body: JSON.stringify(body) }),
  adminUpdateAnnouncement: (
    id: string,
    body: {
      status?: string;
      title?: string;
      content?: string;
      category?: string;
      priority?: number;
      scheduled_for?: string;
      expires_at?: string;
    }
  ) =>
    apiFetch<{ id: string; status: string }>(`/api/v1/admin/announcements/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  adminDeleteAnnouncement: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/v1/admin/announcements/${id}`, { method: "DELETE" }),
  adminAuditLogs: () =>
    apiFetch<{
      total: number;
      logs: { id: string; actor_email: string; action: string; target_type: string; target_id: string | null; outcome: string; metadata: Record<string, unknown>; created_at: string | null }[];
    }>("/api/v1/admin/audit-logs"),
};
