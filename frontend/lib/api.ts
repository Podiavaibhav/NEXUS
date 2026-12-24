export class ApiError extends Error {
  status: number;
  detail: string;
  errors?: Record<string, string[]>;

  constructor(status: number, detail: string, errors?: Record<string, string[]>) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.errors = errors;
  }
}

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export interface AuthResponse {
  access: string;
  user: {
    id: string;
    email: string;
    display_name: string;
    date_joined: string;
    organizations: {
      id: string;
      name: string;
      slug: string;
      business_type: string;
      currency_code: string;
      timezone: string;
      role: "owner" | "admin" | "manager" | "staff";
      is_active: boolean;
    }[];
  };
}

let refreshInFlight: Promise<AuthResponse | null> | null = null;

export async function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch("/api/v1/auth/token/refresh/", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        if (!response.ok) return null;
        const data = (await response.json()) as AuthResponse;
        accessToken = data.access;
        return data;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export interface ApiOptions {
  orgId?: string;
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  signal?: AbortSignal;
}

async function parseError(response: Response): Promise<ApiError> {
  let detail = `Request failed (${response.status}).`;
  let errors: Record<string, string[]> | undefined;
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") detail = data.detail;
    if (data?.errors && typeof data.errors === "object") {
      errors = data.errors as Record<string, string[]>;
    } else if (data && typeof data === "object" && !data.detail) {
      errors = data as Record<string, string[]>;
    }
  } catch {
    // Keep the generic message when the body is not JSON.
  }
  return new ApiError(response.status, detail, errors);
}

function buildRequest(path: string, options: ApiOptions): RequestInit {
  const headers = new Headers(options.headers);
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken && !options.skipAuth) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  if (options.orgId) headers.set("X-Organization-Id", options.orgId);
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    body =
      options.body instanceof FormData
        ? options.body
        : JSON.stringify(options.body);
  }
  return {
    method: options.method ?? "GET",
    headers,
    body,
    credentials: "include",
    signal: options.signal,
  };
}

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, buildRequest(path, options));
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check that the API is running.");
  }

  if (
    response.status === 401 &&
    !options.skipAuth &&
    !path.startsWith("/api/v1/auth/token/") &&
    !path.startsWith("/api/v1/auth/token/refresh") &&
    !path.startsWith("/api/v1/auth/logout")
  ) {
    const refreshed = await refreshSession();
    if (refreshed) {
      response = await fetch(path, buildRequest(path, options));
    } else if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("nexus:unauthorized"));
    }
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) return (await response.json()) as T;
  return (await response.text()) as unknown as T;
}

function withQuery(path: string, params?: Record<string, string | number | boolean | undefined | null>) {
  if (!params) return path;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export type QueryParams = Record<string, string | number | boolean | undefined | null>;

export const api = {
  get<T>(path: string, orgId?: string, params?: QueryParams): Promise<T> {
    return request<T>(withQuery(path, params), { orgId });
  },
  post<T>(path: string, body?: unknown, orgId?: string, headers?: Record<string, string>): Promise<T> {
    return request<T>(path, { method: "POST", body: body ?? {}, orgId, headers });
  },
  patch<T>(path: string, body: unknown, orgId?: string): Promise<T> {
    return request<T>(path, { method: "PATCH", body, orgId });
  },
  delete<T>(path: string, orgId?: string): Promise<T> {
    return request<T>(path, { method: "DELETE", orgId });
  },
  postForm<T>(path: string, form: FormData, orgId?: string, method = "POST"): Promise<T> {
    return request<T>(path, { method, body: form, orgId });
  },
  async download(path: string, orgId: string, filename: string): Promise<void> {
    let response = await fetch(path, buildRequest(path, { orgId }));
    if (response.status === 401) {
      const refreshed = await refreshSession();
      if (refreshed) response = await fetch(path, buildRequest(path, { orgId }));
    }
    if (!response.ok) throw await parseError(response);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.errors) {
      const first = Object.values(error.errors).flat()[0];
      if (first) return first;
    }
    return error.detail;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Try again.";
}

export function fieldErrors(error: unknown): Record<string, string[]> {
  if (error instanceof ApiError && error.errors) return error.errors;
  return {};
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `key-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
