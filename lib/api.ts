const DEFAULT_BASE_URL = "http://localhost:8080";
const ANDROID_EMULATOR_BASE_URL = "http://10.0.2.2:8080";
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

function resolveBaseUrl(): string {
  // Capacitor development server runs on the host and is opened
  // in Android WebView at 10.0.2.2:3000. Route its browser-side
  // API calls back to the host backend at 10.0.2.2:8080.
  if (
    typeof window !== "undefined" &&
    window.location.hostname === "10.0.2.2"
  ) {
    return ANDROID_EMULATOR_BASE_URL;
  }

  const fromEnv =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_API_BASE_URL
      : undefined;

  if (fromEnv && fromEnv.trim()) {
    return fromEnv.replace(/\/+$/, "");
  }

  return DEFAULT_BASE_URL;
}

export const API_BASE_URL = resolveBaseUrl();

export interface ApiSuccess<T> {
  ok: true;
  status: number;
  data: T;
}

export interface ApiFailure {
  ok: false;
  status: number;
  message: string;
  errorCode?: string;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

/**
 * Outcome of a token-refresh attempt, returned by the registered refresher
 * (see `registerTokenRefresher`). The HTTP layer stays framework-agnostic: it
 * only needs to know whether to (a) retry with a fresh token, (b) treat the
 * session as over and hand off to the auth-failure handler, or (c) leave the
 * session intact because refreshing failed for a transient reason.
 *
 *   - "refreshed"       → a new access token is now in place; retry once.
 *   - "session-expired" → the refresh token is missing/invalid/expired; the
 *                         session is genuinely over → clear + redirect.
 *   - "network-error"   → refresh could not reach the server (offline/CORS);
 *                         do NOT log the user out — surface the error and let
 *                         them retry. Never loops.
 */
export type AuthRefreshOutcome = "refreshed" | "session-expired" | "network-error";

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  /** extra headers, e.g. Idempotency-Key */
  headers?: Record<string, string>;
  /**
   * Opt this request OUT of the automatic 401/403 → refresh → retry flow.
   * Set on the auth endpoints themselves (login / register / refresh / logout)
   * so the refresh machinery is never triggered by — or recursed into — an
   * auth call. The `/refresh` call in particular MUST set this so a failed
   * refresh can never attempt to refresh itself.
   */
  skipAuthRefresh?: boolean;
  /**
   * Internal: marks a request that is already the single post-refresh retry.
   * Guarantees the "retry exactly once" contract and makes a refresh loop
   * (401 → refresh → 401 → refresh → …) structurally impossible. Not part of
   * the public API — callers never set this.
   */
  _isRetry?: boolean;
}

interface BackendErrorEnvelope {
  success?: boolean;
  message?: string;
  errorCode?: string;
  data?: unknown;
}

function extractMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const maybe = payload as BackendErrorEnvelope;
  if (typeof maybe.message === "string" && maybe.message.trim()) return maybe.message;
  return fallback;
}

function extractErrorCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const maybe = payload as BackendErrorEnvelope;
  if (typeof maybe.errorCode === "string" && maybe.errorCode.trim()) {
    return maybe.errorCode;
  }

  // HavLook error bodies use `{ success, message, data: { errorCode } }`.
  // Preserve that backend-supplied code without changing status or message.
  if (maybe.data && typeof maybe.data === "object") {
    const nested = (maybe.data as { errorCode?: unknown }).errorCode;
    if (typeof nested === "string" && nested.trim()) return nested;
  }

  return undefined;
}

type TokenGetter = () => string | null;
type AuthFailureNotifier = (status: number, payload: unknown) => void;
type TokenRefresher = () => Promise<AuthRefreshOutcome>;

let getTokenFn: TokenGetter | null = null;
let notifyAuthFailureFn: AuthFailureNotifier | null = null;
let refreshTokenFn: TokenRefresher | null = null;

export function registerAuthTokenGetter(fn: TokenGetter): () => void {
  getTokenFn = fn;
  return () => {
    if (getTokenFn === fn) getTokenFn = null;
  };
}

export function registerAuthFailureHandler(fn: AuthFailureNotifier): () => void {
  notifyAuthFailureFn = fn;
  return () => {
    if (notifyAuthFailureFn === fn) notifyAuthFailureFn = null;
  };
}

/**
 * Register the single-flight token refresher (provided by the client-only
 * auth bootstrap). When an authenticated request fails with an auth-shaped
 * status, `apiRequest` calls this to obtain a fresh access token before
 * retrying. Kept as a registered function — not a direct import — so this
 * module has no dependency on the store, the auth service, or React.
 */
export function registerTokenRefresher(fn: TokenRefresher): () => void {
  refreshTokenFn = fn;
  return () => {
    if (refreshTokenFn === fn) refreshTokenFn = null;
  };
}

function resolveToken(explicit: string | null | undefined): string | null {
  if (explicit === null) return null; // explicit suppression
  if (typeof explicit === "string" && explicit.length > 0) return explicit;
  if (getTokenFn) {
    try {
      return getTokenFn();
    } catch {
      return null;
    }
  }
  return null;
}

function notifyAuthFailure(status: number, payload: unknown): void {
  if (!notifyAuthFailureFn) return;
  try {
    notifyAuthFailureFn(status, payload);
  } catch {
    // Interceptor errors must not break the caller's error flow.
  }
}

/**
 * Only explicit authentication failures are refresh-eligible.
 *
 * 401 / 403 indicate that the current access token was not accepted.
 *
 * Generic application/server errors such as 404, 409, 422 and 500 must
 * NEVER trigger token refresh. A 500 can be a genuine backend failure and
 * refreshing the user's token in response to it can create request loops.
 */
function isRefreshEligibleStatus(status: number): boolean {
  return status === 401;
}

/* ──────────────────────────────────────────────────────────────────────
   Public request function
   ────────────────────────────────────────────────────────────────────── */

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  const { method = "POST", body, token, signal, headers = {} } = options;

  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

  // Temporary server-side diagnostics for the public catalogue only.
  const debugCatalogue =
    typeof window === "undefined" &&
    method === "GET" &&
    path.split("?")[0] === "/api/v1/products";

  const resolvedToken = resolveToken(token);

  // FormData (multipart) bodies must keep the browser-generated multipart
  // boundary, so we never set Content-Type or JSON-serialize them. Every other
  // body is sent as JSON exactly as before.
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  const finalHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(body !== undefined && !isFormData
      ? { "Content-Type": "application/json" }
      : {}),
    ...headers,
  };
  if (resolvedToken) finalHeaders["Authorization"] = `Bearer ${resolvedToken}`;

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId =
    method === "GET"
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, DEFAULT_REQUEST_TIMEOUT_MS)
      : null;

  const clearRequestTimeout = () => {
    if (timeoutId !== null) clearTimeout(timeoutId);
  };

  const onCallerAbort = () => {
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      clearRequestTimeout();
      controller.abort();
    } else {
      signal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  let response: Response;
  const catalogueRequestStartedAt = debugCatalogue ? Date.now() : 0;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
    });
  } catch (networkError) {
    clearRequestTimeout();
    signal?.removeEventListener("abort", onCallerAbort);

    if (debugCatalogue) {
      console.error("[HAVLOOK_CATALOGUE_FETCH_ERROR]", {
        url: url.split("?")[0],
        message: networkError instanceof Error ? networkError.message : "Unknown network error",
        name: networkError instanceof Error ? networkError.name : "UnknownError",
        timedOut,
      });
    }

    return {
      ok: false,
      status: 0,
      message: timedOut
        ? "Request timed out. Please try again."
        : signal?.aborted
          ? "Request was cancelled."
          : networkError instanceof Error
            ? networkError.message
            : "Network error. Please try again.",
      ...(timedOut ? { errorCode: "REQUEST_TIMEOUT" } : {}),
    };
  }

  if (debugCatalogue) {
    console.log("[HAVLOOK_CATALOGUE_HTTP]", {
      url: url.split("?")[0],
      status: response.status,
      fetchDurationMs: Date.now() - catalogueRequestStartedAt,
      contentType: response.headers.get("content-type"),
      cfRay: response.headers.get("cf-ray"),
      redirected: response.redirected,
    });
  }

  // 204 No Content etc — treat as success with undefined data
  if (response.status === 204) {
    clearRequestTimeout();
    signal?.removeEventListener("abort", onCallerAbort);
    return { ok: true, status: 204, data: undefined as T };
  }

  let payload: unknown = null;
  const catalogueBodyStartedAt = debugCatalogue ? Date.now() : 0;
  const contentType = response.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      try {
        payload = await response.json();
      } catch (parseError) {
        if (timedOut) {
          return {
            ok: false,
            status: 0,
            message: "Request timed out. Please try again.",
            errorCode: "REQUEST_TIMEOUT",
          };
        }
        if (debugCatalogue) {
          console.error("[HAVLOOK_CATALOGUE_JSON_ERROR]", {
            name: parseError instanceof Error ? parseError.name : "UnknownError",
          });
        }
        payload = null;
      }
    }
  } finally {
    clearRequestTimeout();
    signal?.removeEventListener("abort", onCallerAbort);
  }

  if (debugCatalogue) {
    console.log("[HAVLOOK_CATALOGUE_BODY]", {
      jsonParseDurationMs: Date.now() - catalogueBodyStartedAt,
      totalRequestDurationMs: Date.now() - catalogueRequestStartedAt,
    });
    const envelope = payload as {
      success?: boolean;
      data?: { content?: unknown[] };
    } | null;

    console.log("[HAVLOOK_CATALOGUE_RESPONSE]", {
      url: url.split("?")[0],
      status: response.status,
      contentType,
      success: envelope?.success,
      productCount: Array.isArray(envelope?.data?.content)
        ? envelope.data.content.length
        : null,
    });
  }

  if (response.ok) {
    return { ok: true, status: response.status, data: payload as T };
  }

  const failure: ApiFailure = {
    ok: false,
    status: response.status,
    message: extractMessage(payload, response.statusText || "Request failed"),
    errorCode: extractErrorCode(payload),
  };

  // ── Transparent access-token refresh ──────────────────────────────────
  // Only an authenticated request (one that actually sent a Bearer token) can
  // have its token rejected, so guest/public calls never enter this path. We
  // also skip the auth endpoints themselves and any request that is already
  // the single post-refresh retry (the `_isRetry` guard makes a refresh loop
  // impossible). A refresher must be registered.
  const authHeaderWasSent = Boolean(resolvedToken);
  const canAttemptRefresh =
    authHeaderWasSent &&
    !options.skipAuthRefresh &&
    !options._isRetry &&
    refreshTokenFn !== null &&
    isRefreshEligibleStatus(response.status);

  if (canAttemptRefresh) {
    let outcome: AuthRefreshOutcome;
    try {
      // Single-flight lives inside the refresher: many simultaneous 401s share
      // ONE refresh network call, then each retries with the new token.
      outcome = await refreshTokenFn!();
    } catch {
      // A throwing refresher is treated as a transient failure — never a loop,
      // never a silent logout.
      outcome = "network-error";
    }

    if (outcome === "refreshed") {
      // Retry EXACTLY once. `resolveToken` re-reads the live token getter, so
      // the retry automatically carries the freshly minted access token.
      return apiRequest<T>(path, { ...options, _isRetry: true });
    }

    if (outcome === "session-expired") {
      // Refresh token missing/invalid/expired → the session is genuinely over.
      notifyAuthFailure(response.status, payload);
    }
    // "network-error" → leave the session intact; just surface the failure.
    return failure;
  }

  // Terminal auth signal for a request that carried auth but is not (or is no
  // longer) refresh-eligible — e.g. the post-refresh retry still came back
  // 401/403, or no refresher is registered. A 500 here is left alone: it is a
  // genuine server error, not a reason to end the session.
  if (
    authHeaderWasSent &&
    !options.skipAuthRefresh &&
    (response.status === 401)
  ) {
    notifyAuthFailure(response.status, payload);
  }

  return failure;
}
