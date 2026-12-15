import {
  parseLoginRequest,
  parseManifest,
  type PublicConfig,
  type SafeSession,
} from "@user-center/next-better-auth/public";

export const AUTH_REQUEST_TIMEOUT_MS = 15_000;
export const AUTH_SLOW_FEEDBACK_MS = 3_000;

export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const header = value.trim();
  const retryAt = /^\d+$/.test(header)
    ? now + Number(header) * 1000
    : /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i.test(header)
      ? Date.parse(header)
      : NaN;
  return Number.isSafeInteger(retryAt) && retryAt > now ? retryAt : undefined;
}

export async function withAuthRequestTimeout<T>(
  signal: AbortSignal,
  request: (signal: AbortSignal) => Promise<T>
): Promise<T> {
  if (signal.aborted) throw signal.reason;
  const controller = new AbortController();
  const requestSignal = controller.signal;
  const abortFromCaller = () => controller.abort(signal.reason);
  signal.addEventListener("abort", abortFromCaller, { once: true });
  const timer = setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS);
  let onRequestAbort: (() => void) | undefined;
  try {
    const aborted = new Promise<never>((_, reject) => {
      onRequestAbort = () => reject(requestSignal.reason);
      requestSignal.addEventListener("abort", onRequestAbort, { once: true });
    });
    const operation = Promise.resolve().then(() => {
      if (requestSignal.aborted) throw requestSignal.reason;
      return request(requestSignal);
    });
    return await Promise.race([aborted, operation]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abortFromCaller);
    if (onRequestAbort) requestSignal.removeEventListener("abort", onRequestAbort);
  }
}

export class AuthRequestError extends Error {
  constructor(
    readonly status: number,
    readonly retryAt?: number
  ) {
    super("SDK_AUTH_REQUEST_FAILED");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeSession(value: unknown): value is SafeSession {
  if (!isRecord(value) || !isRecord(value.user)) return false;
  const { id, name, email, emailVerified } = value.user;
  return (
    typeof id === "string" &&
    id.length > 0 &&
    typeof name === "string" &&
    typeof email === "string" &&
    typeof emailVerified === "boolean" &&
    typeof value.expiresAt === "string" &&
    Number.isFinite(Date.parse(value.expiresAt))
  );
}

// The SDK client in 0.1.10 owns fetch and collapses failed responses. Keep the
// SDK's request and redirect validation while exposing status, headers and abort.
export function createAuthFeedbackClient(publicConfig: PublicConfig) {
  const {
    schemaVersion,
    issuer,
    platformOrigin,
    clientId,
    authBasePath,
    clientSecretEnv,
    sessionSecretEnv,
    returnTo,
    errorPath,
  } = publicConfig;
  const config = parseManifest({
    schemaVersion,
    issuer,
    platformOrigin,
    clientId,
    authBasePath,
    clientSecretEnv,
    sessionSecretEnv,
    returnTo,
    errorPath,
  });

  function call(
    path: "/sign-in/social" | "/sign-out" | "/get-session",
    signal: AbortSignal,
    body?: { returnTo?: string }
  ): Promise<unknown> {
    if (globalThis.location?.origin !== config.platformOrigin) {
      throw new Error("ENVIRONMENT_MISMATCH");
    }
    return withAuthRequestTimeout(signal, async (requestSignal) => {
      const response = await fetch(config.authBasePath + path, {
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        signal: requestSignal,
        ...(body === undefined
          ? { method: "GET" }
          : {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }),
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => undefined);
        throw new AuthRequestError(
          response.status,
          response.status === 429 ? parseRetryAfter(response.headers.get("Retry-After")) : undefined
        );
      }
      return await response.json();
    });
  }

  return {
    async startLogin(signal: AbortSignal, input: { returnTo?: string } = {}) {
      const data = await call("/sign-in/social", signal, parseLoginRequest(input, config));
      if (!isRecord(data) || typeof data.url !== "string") throw new Error("LOGIN_UNAVAILABLE");
      const url = new URL(data.url);
      const issuer = new URL(config.issuer);
      if (
        url.origin !== issuer.origin ||
        url.pathname !== issuer.pathname.replace(/\/$/, "") + "/oauth2/authorize" ||
        url.username ||
        url.password ||
        url.hash
      ) {
        throw new Error("LOGIN_UNAVAILABLE");
      }
      return { url: url.href };
    },
    async getSession(signal: AbortSignal) {
      const data = await call("/get-session", signal);
      if (data === null) return null;
      if (!isSafeSession(data)) throw new Error("CENTER_UNAVAILABLE");
      return data;
    },
    async signOut(signal: AbortSignal) {
      const data = await call("/sign-out", signal, {});
      if (!isRecord(data) || data.success !== true) throw new Error("SIGN_OUT_UNCONFIRMED");
    },
  };
}
