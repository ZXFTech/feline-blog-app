import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  principal: vi.fn(),
  stage: vi.fn(),
  rate: vi.fn(),
  save: vi.fn(),
}));
vi.mock("@/lib/auth/sdk/config", () => ({
  getSdkConfiguration: () => ({ manifest: { platformOrigin: "https://blog.example.test" } }),
}));
vi.mock("@/lib/auth/sdk/server", () => ({
  getSdkIntegration: () => ({ getIdentity: mocks.identity, getPrincipal: mocks.principal }),
}));
vi.mock("@/lib/auth/sdk/business", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/sdk/business")>()),
  assertProfileStage: mocks.stage,
}));
vi.mock("@/lib/auth/sdk/profile", () => ({
  consumeProfileRate: mocks.rate,
  saveProfile: mocks.save,
  trustedProfileIp: () => "no-trusted-ip",
}));
import { SdkHostError } from "@/lib/auth/sdk/business";
import { emailSnapshotDigest, profileAccountBinding } from "@/lib/auth/sdk/profile-input";
import { GET, POST } from "./route";
const payload = {
  action: "complete-profile",
  username: "Reader",
  emailConfirmed: true,
  emailSnapshotDigest: "a".repeat(64),
};
const request = (body: unknown = payload, headers: Record<string, string> = {}) =>
  new Request("https://blog.example.test/api/account/setup", {
    method: "POST",
    headers: {
      Origin: "https://blog.example.test",
      "Content-Type": "application/json",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rate.mockResolvedValue(true);
  mocks.identity.mockResolvedValue({ authUserId: "new-user" });
  mocks.save.mockResolvedValue({ returnTo: "/profile", user: { id: "new-user", role: "USER" } });
  mocks.principal.mockResolvedValue({ status: "anonymous" });
  mocks.stage.mockResolvedValue(undefined);
});
it.each<Record<string, string>>([
  { Origin: "https://other.example.test" },
  { Origin: "" },
  { "sec-fetch-site": "cross-site" },
])("rejects a foreign or missing origin before rate or identity work", async (headers) => {
  expect((await POST(request(payload, headers))).status).toBe(403);
  expect(mocks.identity).not.toHaveBeenCalled();
  expect(mocks.rate).not.toHaveBeenCalled();
});
it("accepts only JSON and strict bounded DTOs", async () => {
  expect(
    (await POST(request(payload, { "Content-Type": "application/x-www-form-urlencoded" }))).status
  ).toBe(415);
  for (const body of [
    "invalid json",
    "x".repeat(4097),
    { ...payload, role: "ROOT" },
    { ...payload, email: "browser@example.test" },
  ])
    expect((await POST(request(body))).status).toBe(400);
  expect(mocks.save).not.toHaveBeenCalled();
});
it("does not save an anonymous identity", async () => {
  mocks.identity.mockResolvedValue(null);
  expect((await POST(request())).status).toBe(401);
  expect(mocks.save).not.toHaveBeenCalled();
});
it("does not auto retry profile rate limits", async () => {
  mocks.rate.mockResolvedValue(false);
  const response = await POST(request());
  expect(response.status).toBe(429);
  expect(response.headers.get("Retry-After")).toBe("60");
  expect(mocks.identity).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});
it("takes the user ID only from the SDK and returns no authentication secrets", async () => {
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(mocks.save).toHaveBeenCalledWith({ authUserId: "new-user" }, payload);
  expect(await response.json()).toMatchObject({
    data: { user: { id: "new-user", role: "USER" }, returnTo: "/profile" },
  });
});
it.each([
  ["PROFILE_CONFLICT", 409],
  ["INITIALIZATION_PENDING", 403],
  ["PROFILE_REQUIRED", 403],
  ["AUTH_UNAVAILABLE", 503],
] as const)("keeps %s distinct", async (code, status) => {
  mocks.save.mockRejectedValue(new SdkHostError(code));
  expect((await POST(request())).status).toBe(status);
});

const ownBinding = profileAccountBinding("own-account");
const query = (params: string, headers?: Record<string, string>) =>
  new Request(`https://blog.example.test/api/account/setup?${params}`, {
    headers: {
      "X-Feline-Profile-Binding": ownBinding,
      ...headers,
    },
  });

it("rejects cross-site or ambiguous reads before checking the account", async () => {
  expect((await GET(query("action=confirm-email&action=confirm-email"))).status).toBe(400);
  expect((await GET(query("action=confirm-email&userId=other"))).status).toBe(400);
  expect((await GET(query("action=confirm-email", { "Sec-Fetch-Site": "same-site" }))).status).toBe(
    403
  );
  expect(
    (await GET(query("action=confirm-email", { Origin: "https://other.example.test" }))).status
  ).toBe(403);
  expect(mocks.principal).not.toHaveBeenCalled();
});

it("requires a session and preserves installation and mapping gates when reading", async () => {
  const read = query("action=confirm-email");
  expect((await GET(read)).status).toBe(401);
  const identity = { authUserId: "own-account", profile: { email: "reader@example.test" } };
  mocks.principal.mockResolvedValue({ status: "mapping-required", identity });
  mocks.stage.mockRejectedValueOnce(new SdkHostError("INITIALIZATION_PENDING"));
  expect((await GET(read)).headers.get("X-Auth-Code")).toBe("INITIALIZATION_PENDING");
  expect((await GET(read)).headers.get("X-Auth-Code")).toBe("PROFILE_REQUIRED");
  const setup = await GET(query("action=complete-profile"));
  expect(setup.status).toBe(200);
  expect(await setup.json()).toMatchObject({ data: { profile: null } });
  expect(mocks.stage).toHaveBeenCalledWith(identity);
  expect(mocks.rate).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});

it("returns only the current user's profile snapshot and does not write or cache it", async () => {
  const email = "current@example.test";
  mocks.principal.mockResolvedValue({
    status: "authenticated",
    identity: { authUserId: "own-account", subject: "private-subject", profile: { email } },
    user: { id: "own-account", username: "Reader", email: "contact@example.test", role: "ROOT" },
  });
  const response = await GET(query("action=confirm-email", { "Sec-Fetch-Site": "same-origin" }));
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({
    error: false,
    message: "success",
    data: {
      email,
      emailDigest: emailSnapshotDigest(email),
      profile: { username: "Reader", contactEmail: "contact@example.test" },
    },
  });
  expect(mocks.rate).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});

it("rejects a stale account binding without returning or saving a different account's profile", async () => {
  mocks.principal.mockResolvedValue({
    status: "authenticated",
    identity: { authUserId: "other-account", profile: { email: "other@example.test" } },
    user: { username: "Other", email: "other@example.test" },
  });
  const missing = await GET(
    new Request("https://blog.example.test/api/account/setup?action=confirm-email")
  );
  const read = await GET(query("action=confirm-email"));
  const write = await POST(request(payload, { "X-Feline-Profile-Binding": ownBinding }));
  for (const response of [missing, read, write]) {
    expect(response.status).toBe(409);
    expect(response.headers.get("X-Auth-Code")).toBe("ACCOUNT_CHANGED");
    expect(await response.json()).toMatchObject({ data: null });
  }
  expect(mocks.stage).not.toHaveBeenCalled();
  expect(mocks.rate).toHaveBeenCalledTimes(1);
  expect(mocks.save).not.toHaveBeenCalled();
});
