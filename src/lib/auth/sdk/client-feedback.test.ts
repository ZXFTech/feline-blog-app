// @vitest-environment-options {"url":"https://blog.example.test"}

import type { PublicConfig } from "@user-center/next-better-auth/public";
import { afterEach, expect, it, vi } from "vitest";
import { AUTH_REQUEST_TIMEOUT_MS, createAuthFeedbackClient } from "@/lib/auth/sdk/client-feedback";

const config: PublicConfig = {
  schemaVersion: 1,
  issuer: "https://center.example.test/issuer",
  canonicalIssuer: "https://center.example.test/issuer",
  centerOrigin: "https://center.example.test",
  platformOrigin: "https://blog.example.test",
  clientId: "test-blog",
  providerId: "test-provider",
  authBasePath: "/api/auth",
  callbackUrl: "https://blog.example.test/api/auth/callback/test-provider",
  discoveryUrl: "https://center.example.test/issuer/.well-known/openid-configuration",
  cookiePrefix: "test-blog",
  clientSecretEnv: "TEST_CLIENT_SECRET",
  sessionSecretEnv: "TEST_SESSION_SECRET",
  returnTo: {
    fallback: "/profile",
    allowedPaths: ["/profile", "/blog/drafts"],
    allowedPathPrefixes: [],
    allowedQueryKeys: [],
  },
  errorPath: "/auth/error",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("preserves SDK login origin, route, credentials and return policy", async () => {
  const url = "https://center.example.test/issuer/oauth2/authorize?state=fixture";
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ url }));
  vi.stubGlobal("fetch", fetch);
  const client = createAuthFeedbackClient(config);
  const { signal } = new AbortController();
  await expect(client.startLogin(signal, { returnTo: "/blog/drafts" })).resolves.toEqual({ url });
  expect(fetch).toHaveBeenCalledExactlyOnceWith("/api/auth/sign-in/social", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: expect.any(AbortSignal),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnTo: "/blog/drafts" }),
  });
  await expect(
    client.startLogin(signal, { returnTo: "https://other.example.test" })
  ).rejects.toThrow("INVALID_RETURN_TO");
  const otherOrigin = createAuthFeedbackClient({
    ...config,
    platformOrigin: "https://other.example.test",
  });
  await expect(otherOrigin.getSession(signal)).rejects.toThrow("ENVIRONMENT_MISMATCH");
  expect(fetch).toHaveBeenCalledTimes(1);

  fetch.mockResolvedValueOnce(
    Response.json({ url: "https://other.example.test/issuer/oauth2/authorize" })
  );
  await expect(client.startLogin(signal)).rejects.toThrow("LOGIN_UNAVAILABLE");
});

it("retains rate-limit status and both Retry-After formats while treating 503 separately", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
  const response = (status: number, header: string) =>
    new Response(null, { status, headers: { "Retry-After": header } });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response(429, "5"))
    .mockResolvedValueOnce(response(429, "Wed, 09 Dec 2026 12:00:10 GMT"))
    .mockResolvedValueOnce(response(503, "25"));
  vi.stubGlobal("fetch", fetch);
  const client = createAuthFeedbackClient(config);
  const { signal } = new AbortController();
  await expect(client.startLogin(signal)).rejects.toMatchObject({
    status: 429,
    retryAt: Date.now() + 5_000,
  });
  await expect(client.getSession(signal)).rejects.toMatchObject({
    status: 429,
    retryAt: Date.now() + 10_000,
  });
  await expect(client.signOut(signal)).rejects.toMatchObject({ status: 503, retryAt: undefined });
  expect(fetch).toHaveBeenCalledTimes(3);
});

it("bounds a stalled logout response body and does not replay the write", async () => {
  vi.useFakeTimers();
  const fetch = vi
    .fn<(path: string, init: RequestInit) => Promise<Pick<Response, "ok" | "json">>>()
    .mockResolvedValue({
      ok: true,
      json: () => new Promise(() => undefined),
    });
  vi.stubGlobal("fetch", fetch);
  const client = createAuthFeedbackClient(config);
  const result = client.signOut(new AbortController().signal);
  const rejected = expect(result).rejects.toMatchObject({ name: "AbortError" });
  await vi.advanceTimersByTimeAsync(AUTH_REQUEST_TIMEOUT_MS);
  await rejected;
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
});

it("uses only a valid session response or explicit null as a confirmed outcome", async () => {
  const session = {
    user: { id: "test-account", name: "Reader", email: "reader@example.test", emailVerified: true },
    expiresAt: "2026-12-09T21:00:00.000Z",
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ success: false }))
    .mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json(null));
  vi.stubGlobal("fetch", fetch);
  const client = createAuthFeedbackClient(config);
  const { signal } = new AbortController();
  await expect(client.getSession(signal)).rejects.toThrow("CENTER_UNAVAILABLE");
  await expect(client.signOut(signal)).rejects.toThrow("SIGN_OUT_UNCONFIRMED");
  await expect(client.getSession(signal)).resolves.toEqual(session);
  await expect(client.getSession(signal)).resolves.toBeNull();
  expect(fetch.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
    ["/api/auth/get-session", "GET"],
    ["/api/auth/sign-out", "POST"],
    ["/api/auth/get-session", "GET"],
    ["/api/auth/get-session", "GET"],
  ]);
});
