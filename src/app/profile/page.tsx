import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { AuthFrame } from "@/components/Auth/AuthFrame";
import { AccountDetails, AccountSessionSection } from "@/components/Auth/AccountDetails";
import { SdkControls } from "@/components/Auth/SdkAuth";
import { buttonVariants } from "@/components/ui/button";
import { getSdkIntegration } from "@/lib/auth/sdk/server";
import { getSdkConfiguration } from "@/lib/auth/sdk/config";
import {
  assertProfileAllowed,
  isBusinessReady,
  readInstallation,
  SdkHostError,
} from "@/lib/auth/sdk/business";
import { emailSnapshotDigest, profileAccountBinding } from "@/lib/auth/sdk/profile-input";
import type { PublicConfig } from "@user-center/next-better-auth/public";
export const dynamic = "force-dynamic";
export const metadata = { title: "账号与安全", robots: { index: false, follow: false } };
export default async function Profile() {
  let data;
  let publicConfig: PublicConfig | null = null;
  try {
    const config = getSdkConfiguration();
    publicConfig = config.publicConfig;
    const principal = await getSdkIntegration().getPrincipal(new Headers(await headers()));
    if (principal.status === "anonymous") redirect("/login");
    if (principal.status === "mapping-required") redirect("/auth/setup");
    const state = await readInstallation();
    assertProfileAllowed(state, principal.identity);
    data = { config, principal, state };
  } catch (error) {
    unstable_rethrow(error);
    const pending = error instanceof SdkHostError && error.code === "INITIALIZATION_PENDING";
    return (
      <AuthFrame title={pending ? "业务初始化中" : "账号暂时不可用"} currentPage="/profile">
        <p role="alert">
          {pending
            ? "初始化尚未完成，当前账号暂不能查看博客资料。"
            : "暂时无法核验账号，请稍后重试。"}
        </p>
        {!pending ? (
          <a
            href="/profile"
            className={buttonVariants({ variant: "primary", className: "self-start" })}
          >
            重新检查账号
          </a>
        ) : null}
        {publicConfig ? (
          <AccountSessionSection>
            <SdkControls config={publicConfig} mode="logout" layout="inline" />
          </AccountSessionSection>
        ) : null}
      </AuthFrame>
    );
  }
  const { config, principal, state } = data;
  const user = principal.user;
  const authenticationEmail = principal.identity.profile.email;
  return (
    <AuthFrame title="账号与安全" variant="settings">
      {!isBusinessReady(state) ? <p role="status">业务正在维护，账号和资料仍可检查。</p> : null}
      <AccountDetails
        key={user.id}
        userId={user.id}
        username={user.username}
        role={user.role}
        contactEmail={user.email}
        authenticationEmail={authenticationEmail}
        emailDigest={emailSnapshotDigest(authenticationEmail)}
        accountBinding={profileAccountBinding(principal.identity.authUserId)}
        sessionControls={<SdkControls config={config.publicConfig} mode="logout" layout="inline" />}
      />
    </AuthFrame>
  );
}
