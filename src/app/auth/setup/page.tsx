import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import {
  IntegrationError,
  validateReturnTo,
  type PublicConfig,
} from "@user-center/next-better-auth/public";
import { getSdkIntegration } from "@/lib/auth/sdk/server";
import { getSdkConfiguration } from "@/lib/auth/sdk/config";
import { assertProfileStage, SdkHostError } from "@/lib/auth/sdk/business";
import { emailSnapshotDigest, profileAccountBinding } from "@/lib/auth/sdk/profile-input";
import { ProfileSetupForm } from "@/components/Auth/ProfileSetupForm";
import { AuthFrame } from "@/components/Auth/AuthFrame";
import { AccountSessionSection } from "@/components/Auth/AccountDetails";
import { SdkControls } from "@/components/Auth/SdkAuth";
import { buttonVariants } from "@/components/ui/button";
import { authRetryHref } from "@/lib/auth/sdk/retry-href";
export const dynamic = "force-dynamic";
export default async function Setup({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo: requestedReturnTo } = await searchParams;
  let data;
  let target: string | undefined;
  let publicConfig: PublicConfig | null = null;
  try {
    const config = getSdkConfiguration();
    publicConfig = config.publicConfig;
    target = validateReturnTo(requestedReturnTo, config.manifest);
    const principal = await getSdkIntegration().getPrincipal(new Headers(await headers()));
    if (principal.status === "anonymous") redirect(`/login?returnTo=${encodeURIComponent(target)}`);
    if (principal.status === "authenticated") redirect(target);
    await assertProfileStage(principal.identity);
    data = {
      target,
      email: principal.identity.profile.email,
      accountBinding: profileAccountBinding(principal.identity.authUserId),
    };
  } catch (error) {
    unstable_rethrow(error);
    if (
      target === undefined &&
      error instanceof IntegrationError &&
      error.code === "INVALID_RETURN_TO"
    ) {
      return (
        <AuthFrame title="资料确认返回地址无效">
          <p role="alert">重新打开后将使用默认返回地址。</p>
          <a
            href="/auth/setup"
            className={buttonVariants({ variant: "primary", className: "self-start" })}
          >
            重新打开资料确认页
          </a>
        </AuthFrame>
      );
    }
    const pending = error instanceof SdkHostError && error.code === "INITIALIZATION_PENDING";
    const retryPath = authRetryHref("/auth/setup", target ?? requestedReturnTo);
    return (
      <AuthFrame title={pending ? "业务初始化中" : "暂时无法完成资料"}>
        <p role="alert">
          {pending ? "初始化尚未完成，当前账号暂不能确认资料。" : "暂时无法核验账号，请稍后重试。"}
        </p>
        {!pending ? (
          <a
            href={retryPath}
            className={buttonVariants({ variant: "primary", className: "self-start" })}
          >
            重新检查资料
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
  return (
    <AuthFrame title="完成博客资料" showNavigation={false}>
      <ProfileSetupForm
        key={data.accountBinding}
        email={data.email}
        emailDigest={emailSnapshotDigest(data.email)}
        accountBinding={data.accountBinding}
        returnTo={data.target}
      />
      {publicConfig ? (
        <AccountSessionSection>
          <SdkControls config={publicConfig} mode="logout" layout="inline" />
        </AccountSessionSection>
      ) : null}
    </AuthFrame>
  );
}
