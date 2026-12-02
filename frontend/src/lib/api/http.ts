import { clearSession, DEMO_MESSAGE, getAccessToken, isDemoToken } from "@/lib/auth-storage";

// Same-origin by default: Next rewrites /api/v1 → the API (see next.config.ts).
// Override only if the browser must call the API on a different host.
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";

export class ApiError extends Error {
  status: number;
  /** A machine-readable reason, when the API sends `detail: {code, message, ...}`. */
  code?: string;
  /** The rest of that detail object (for example `resets_at`). */
  data?: Record<string, unknown>;

  constructor(message: string, status: number, code?: string, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

async function errorFrom(res: Response): Promise<ApiError> {
  const fallback = res.statusText || "Request failed";
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return new ApiError(data.detail, res.status);
    if (Array.isArray(data.detail)) {
      return new ApiError(data.detail.map((d: { msg?: string }) => d.msg ?? JSON.stringify(d)).join("; "), res.status);
    }
    if (data.detail && typeof data.detail === "object") {
      const detail = data.detail as Record<string, unknown>;
      const message = typeof detail.message === "string" ? detail.message : fallback;
      return new ApiError(message, res.status, typeof detail.code === "string" ? detail.code : undefined, detail);
    }
    if (data.message) return new ApiError(data.message, res.status);
    if (data.error) return new ApiError(data.error, res.status);
  } catch {
    /* ignore */
  }
  return new ApiError(fallback, res.status);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  // FormData needs the browser to set its own Content-Type (with the multipart
  // boundary) — forcing JSON here would break file uploads.
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getAccessToken();
    if (isDemoToken(token)) throw new ApiError(DEMO_MESSAGE, 503);
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  // no-store: API responses are per-request and shouldn't be served from the
  // browser's HTTP cache — and, concretely, this is what stops a stale cached
  // redirect (e.g. an old permanent redirect for a since-fixed route) from
  // being replayed silently instead of hitting the network.
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers, cache: "no-store" });

  if (res.status === 401 && auth) {
    clearSession();
    if (typeof window !== "undefined" && window.location.pathname !== "/signin") {
      // Hard redirect (not router.push): this runs outside React/Next.js routing context
      // and must force a full reset of all client state, not just navigate.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/signin";
    }
  }

  if (!res.ok) {
    throw await errorFrom(res);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Like apiFetch, but for binary/text responses (audio, transcript files) that
 * aren't JSON — same auth header + 401 handling, no res.json() parsing. */
export async function apiFetchBlob(path: string, options: RequestInit = {}): Promise<Blob> {
  const headers = new Headers(options.headers);
  const token = getAccessToken();
  if (isDemoToken(token)) throw new ApiError(DEMO_MESSAGE, 503);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers, cache: "no-store" });

  if (res.status === 401) {
    clearSession();
    if (typeof window !== "undefined" && window.location.pathname !== "/signin") {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/signin";
    }
  }

  if (!res.ok) {
    throw await errorFrom(res);
  }

  return res.blob();
}

export function langQuery(langs: string[]): string {
  if (!langs.length) return "";
  return `?languages=${encodeURIComponent(langs.join(","))}`;
}
