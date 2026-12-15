// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { describeIntegration } from "@user-center/next-better-auth/config";

const mocks = vi.hoisted(() => ({
  configuration: vi.fn(),
  principal: vi.fn(),
  stage: vi.fn(),
  installation: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw Error("UNEXPECTED_REDIRECT");
  },
  unstable_rethrow: () => {},
  usePathname: () => "/login",
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/sdk/config", () => ({ getSdkConfiguration: mocks.configuration }));
vi.mock("@/lib/auth/sdk/server", () => ({
  getSdkIntegration: () => ({ getPrincipal: mocks.principal }),
}));
vi.mock("@/lib/auth/sdk/business", () => ({
  assertProfileStage: mocks.stage,
  readInstallation: mocks.installation,
  isBusinessReady: (state: { phase: string }) => state.phase === "ready",
  assertProfileAllowed: vi.fn(),
  SdkHostError: class extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  },
}));
vi.mock("@/components/Auth/SdkAuth", () => ({
  SdkControls: ({
    mode,
    layout,
    secondaryActions,
  }: {
    mode: string;
    layout?: string;
    secondaryActions?: ReactNode;
  }) => (mode === "logout" ? <button data-layout={layout}>退出当前平台</button> : secondaryActions),
  SdkSessionCheck: () => <button>检查会话状态</button>,
}));
import Setup from "@/app/auth/setup/page";
import Profile from "@/app/profile/page";
import Login from "@/app/login/page";
import Register from "@/app/register/page";
import AuthErrorPage from "@/app/auth/error/page";
import { SdkHostError } from "@/lib/auth/sdk/business";
import AuthProviders, { type CtxUser } from "@/providers/AuthProviders";

const signedInUser: CtxUser = {
  id: "reader-id",
  username: "读者",
  email: "reader@example.test",
  role: "ROOT",
};

function renderAuthPage(
  page: ReactNode,
  initialUser: CtxUser | null = null,
  initialUnavailable = false
) {
  return renderToStaticMarkup(
    <AuthProviders initialUser={initialUser} initialUnavailable={initialUnavailable}>
      {page}
    </AuthProviders>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  const manifest = {
    schemaVersion: 1,
    issuer: "https://center.example.test/api/auth",
    platformOrigin: "https://blog.example.test",
    clientId: "test-client",
    clientSecretEnv: "CLIENT_SECRET",
    sessionSecretEnv: "SESSION_SECRET",
    authBasePath: "/api/auth",
    errorPath: "/auth/error",
    returnTo: {
      fallback: "/profile",
      allowedPaths: ["/profile", "/blog/drafts"],
      allowedPathPrefixes: [],
      allowedQueryKeys: ["tab"],
    },
  };
  mocks.configuration.mockReturnValue({ manifest, publicConfig: describeIntegration(manifest) });
  mocks.principal.mockRejectedValue(Error("CENTER_UNAVAILABLE"));
  mocks.installation.mockResolvedValue({ phase: "ready" });
});

it("separates an unsupported return address from a sign-in or profile outage", async () => {
  const searchParams = Promise.resolve({ returnTo: "//elsewhere.example.test" });
  const login = renderAuthPage(await Login({ searchParams }));
  const setup = renderAuthPage(await Setup({ searchParams }));

  expect(login).toContain("登录返回地址无效");
  expect(login).toContain('href="/login"');
  expect(setup).toContain("资料确认返回地址无效");
  expect(setup).toMatch(
    /<a href="\/auth\/setup" class="[^"]*\bbg-primary\b[^"]*">重新打开资料确认页<\/a>/
  );
  expect(setup).not.toContain("elsewhere.example.test");
  expect(mocks.principal).not.toHaveBeenCalled();
});

it.each([
  ["ACCOUNT_CONFLICT", "此用户中心账号无法关联已有资料"],
  ["ENVIRONMENT_MISMATCH", "认证环境暂时不匹配"],
  [undefined, "认证未完成，请返回登录页重新发起。"],
])("offers the relevant recovery action first for %s", async (code, message) => {
  const page = await AuthErrorPage({ searchParams: Promise.resolve({ code }) });
  const anonymous = renderAuthPage(page);
  const authenticated = renderAuthPage(page, signedInUser);

  expect(anonymous).toContain(`role="alert">${message}`);
  expect(anonymous).toContain('href="/login"');
  expect(anonymous).not.toContain('href="/profile"');
  expect(authenticated.indexOf('href="/profile"')).toBeGreaterThan(
    authenticated.indexOf('href="/login"')
  );
});

it("shows the account entry on login and registration only with a verified account", async () => {
  const login = await Login({ searchParams: Promise.resolve({}) });
  const register = Register();

  for (const page of [login, register]) {
    expect(renderAuthPage(page)).not.toContain('href="/profile"');
    expect(renderAuthPage(page, signedInUser, true)).not.toContain('href="/profile"');
    expect(renderAuthPage(page, signedInUser)).toContain('href="/profile"');
  }
  expect(mocks.principal).not.toHaveBeenCalled();
});

it("offers a session check on the error page without going through the profile gate", async () => {
  const html = renderAuthPage(
    await AuthErrorPage({ searchParams: Promise.resolve({ code: "SIGN_OUT_UNCONFIRMED" }) })
  );
  expect(html).toContain("检查会话状态");
  expect(html).not.toContain('href="/profile"');
});

it("preserves the return destination on a temporary login configuration failure", async () => {
  mocks.configuration.mockImplementation(() => {
    throw Error("TEMPORARY");
  });
  const html = renderAuthPage(
    await Login({ searchParams: Promise.resolve({ returnTo: "/blog/drafts?tab=recent" }) })
  );
  expect(html).toContain("登录暂时不可用");
  expect(html).toContain('href="/login?returnTo=%2Fblog%2Fdrafts%3Ftab%3Drecent"');
});

it("offers a primary retry with the validated return address during a setup outage", async () => {
  const html = renderAuthPage(
    await Setup({ searchParams: Promise.resolve({ returnTo: "/blog/drafts?tab=recent" }) })
  );

  expect(html).toContain("暂时无法核验账号");
  expect(html).toMatch(
    /<a href="\/auth\/setup\?returnTo=%2Fblog%2Fdrafts%3Ftab%3Drecent" class="[^"]*\bbg-primary\b[^"]*">重新检查资料<\/a>/
  );
});

it("offers a primary retry during an account verification outage", async () => {
  const html = renderAuthPage(await Profile());

  expect(html).toMatch(/<a href="\/profile" class="[^"]*\bbg-primary\b[^"]*">重新检查账号<\/a>/);
});

it.each([
  { authenticationEmail: "reader@example.test", emailChanged: false },
  { authenticationEmail: "updated@example.test", emailChanged: true },
])(
  "offers account email confirmation when emailChanged=$emailChanged",
  async ({ authenticationEmail, emailChanged }) => {
    mocks.principal.mockResolvedValue({
      status: "authenticated",
      user: { id: "example-user-id", username: "读者", email: "reader@example.test", role: "ROOT" },
      identity: { authUserId: "example-user-id", profile: { email: authenticationEmail } },
    });

    const html = renderAuthPage(await Profile());

    expect(html).toContain("基本资料");
    expect(html).toContain("example-user-id");
    expect(html).toContain("当前认证邮箱");
    expect(html).toContain("博客联系邮箱");
    const disclosure = html.match(/<details([^>]*)><summary[^>]*>重新确认联系邮箱<\/summary>/);
    if (emailChanged) expect(disclosure?.[1]).toContain(' open=""');
    else expect(disclosure?.[1]).not.toContain(' open=""');
    expect(disclosure).not.toBeNull();
    expect(html).toContain('data-layout="inline"');
    expect(html).not.toContain('href="/login"');
  }
);

const pages = [
  { name: "setup", render: () => Setup({ searchParams: Promise.resolve({}) }) },
  { name: "profile", render: () => Profile() },
];
it.each(pages)(
  "keeps signout reachable when $name identity verification fails",
  async ({ render }) => {
    const html = renderAuthPage(await render());
    expect(html).toContain("退出当前平台");
    expect(html).toContain('role="alert"');
  }
);
it.each(pages)(
  "does not offer a nonfunctional signout on $name without configuration",
  async ({ render }) => {
    mocks.configuration.mockImplementation(() => {
      throw Error("ENVIRONMENT_MISMATCH");
    });
    const html = renderAuthPage(await render());
    expect(html).not.toContain("退出当前平台");
  }
);
it("lets an unmapped user sign out while keeping focus on profile completion", async () => {
  mocks.principal.mockResolvedValue({
    status: "mapping-required",
    identity: { authUserId: "example-user-id", profile: { email: "reader@example.test" } },
  });
  mocks.stage.mockResolvedValue(undefined);
  const html = renderAuthPage(await Setup({ searchParams: Promise.resolve({}) }));
  expect(html).toContain("完成博客资料");
  expect(html).toContain("当前会话");
  expect(html).toContain("退出当前平台");
  expect(html).not.toContain('href="/profile"');
  expect(html).not.toContain('href="/login"');
});
it("keeps signout reachable when an unmapped user is blocked by initialization", async () => {
  mocks.principal.mockResolvedValue({
    status: "mapping-required",
    identity: { profile: { email: "reader@example.test" } },
  });
  mocks.stage.mockRejectedValue(new SdkHostError("INITIALIZATION_PENDING"));
  const html = renderAuthPage(await Setup({ searchParams: Promise.resolve({}) }));
  expect(html).not.toContain("<form");
  expect(html).toContain("退出当前平台");
  expect(html).toContain("业务初始化中");
  expect(html).not.toContain("重新检查资料");
});
