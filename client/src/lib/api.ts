import type {
  AnalysisResponse,
  Assignment,
  AuthResponse,
  CalendarUpdateInput,
  Dependency,
  DependencyCreateInput,
  DependencyUpdateInput,
  Holiday,
  HolidayCreateInput,
  LoginInput,
  Project,
  ProjectCreateInput,
  ProjectSnapshot,
  ProjectUpdateInput,
  RegisterInput,
  Resource,
  ResourceCreateInput,
  ResourceUpdateInput,
  Task,
  TaskCreateInput,
  TaskMoveInput,
  TaskUpdateInput,
  User,
} from "@gantt/shared";

const TOKEN_KEY = "gantt.token";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details: unknown = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // localStorage tidak tersedia (mode privat); sesi hanya bertahan di memori.
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; details?: unknown } }
    | null;

  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith("/auth/login")) {
      setToken(null);
      window.dispatchEvent(new Event("auth:expired"));
    }
    const error = payload?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "REQUEST_FAILED",
      error?.message ?? "Permintaan gagal diproses",
      error?.details ?? {},
    );
  }

  return payload as T;
}

export const api = {
  auth: {
    register: (input: RegisterInput) =>
      request<AuthResponse>("/auth/register", { method: "POST", body: input }),
    login: (input: LoginInput) =>
      request<AuthResponse>("/auth/login", { method: "POST", body: input }),
    me: () => request<User>("/auth/me"),
  },
  projects: {
    list: () => request<Project[]>("/projects"),
    create: (input: ProjectCreateInput) =>
      request<Project>("/projects", { method: "POST", body: input }),
    snapshot: (projectId: string) =>
      request<ProjectSnapshot>(`/projects/${projectId}`),
    update: (projectId: string, input: ProjectUpdateInput) =>
      request<Project>(`/projects/${projectId}`, { method: "PATCH", body: input }),
    remove: (projectId: string) =>
      request<void>(`/projects/${projectId}`, { method: "DELETE" }),
  },
  tasks: {
    create: (projectId: string, input: TaskCreateInput) =>
      request<{ tasks: Task[] }>(`/projects/${projectId}/tasks`, {
        method: "POST",
        body: input,
      }),
    update: (taskId: string, input: TaskUpdateInput) =>
      request<{ tasks: Task[] }>(`/tasks/${taskId}`, {
        method: "PATCH",
        body: input,
      }),
    remove: (taskId: string) =>
      request<{ tasks: Task[] }>(`/tasks/${taskId}`, { method: "DELETE" }),
    move: (taskId: string, input: TaskMoveInput) =>
      request<{ tasks: Task[] }>(`/tasks/${taskId}/move`, {
        method: "POST",
        body: input,
      }),
    addDependency: (taskId: string, input: DependencyCreateInput) =>
      request<{ tasks: Task[] }>(`/tasks/${taskId}/dependencies`, {
        method: "POST",
        body: input,
      }),
    addAssignment: (taskId: string, input: { resourceId: string; allocationPercent: number }) =>
      request<Assignment>(`/tasks/${taskId}/assignments`, {
        method: "POST",
        body: input,
      }),
  },
  dependencies: {
    update: (dependencyId: string, input: DependencyUpdateInput) =>
      request<{ tasks: Task[] }>(`/dependencies/${dependencyId}`, {
        method: "PATCH",
        body: input,
      }),
    remove: (dependencyId: string) =>
      request<{ tasks: Task[] }>(`/dependencies/${dependencyId}`, {
        method: "DELETE",
      }),
  },
  resources: {
    list: (projectId: string) =>
      request<Resource[]>(`/projects/${projectId}/resources`),
    create: (projectId: string, input: ResourceCreateInput) =>
      request<Resource>(`/projects/${projectId}/resources`, {
        method: "POST",
        body: input,
      }),
    update: (resourceId: string, input: ResourceUpdateInput) =>
      request<Resource>(`/resources/${resourceId}`, {
        method: "PATCH",
        body: input,
      }),
    remove: (resourceId: string) =>
      request<void>(`/resources/${resourceId}`, { method: "DELETE" }),
  },
  assignments: {
    update: (assignmentId: string, allocationPercent: number) =>
      request<Assignment>(`/assignments/${assignmentId}`, {
        method: "PATCH",
        body: { allocationPercent },
      }),
    remove: (assignmentId: string) =>
      request<void>(`/assignments/${assignmentId}`, { method: "DELETE" }),
  },
  calendar: {
    updateWeekend: (projectId: string, input: CalendarUpdateInput) =>
      request<{ tasks: Task[] }>(`/projects/${projectId}/calendar`, {
        method: "PUT",
        body: input,
      }),
    addHoliday: (projectId: string, input: HolidayCreateInput) =>
      request<{ tasks: Task[] }>(`/projects/${projectId}/holidays`, {
        method: "POST",
        body: input,
      }),
    removeHoliday: (holidayId: string) =>
      request<{ tasks: Task[] }>(`/holidays/${holidayId}`, { method: "DELETE" }),
  },
  analysis: {
    get: (projectId: string) =>
      request<AnalysisResponse>(`/projects/${projectId}/analysis`),
  },
};

export type { Dependency, Holiday, Task };
