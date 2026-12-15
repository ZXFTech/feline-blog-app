import { IntegrationError, validateReturnTo } from "@user-center/next-better-auth/public";
import { getSdkConfiguration } from "@/lib/auth/sdk/config";
import { AuthFrame } from "@/components/Auth/AuthFrame";
import { SdkControls } from "@/components/Auth/SdkAuth";
import { buttonVariants } from "@/components/ui/button";
import { authRetryHref } from "@/lib/auth/sdk/retry-href";

export const dynamic = "force-dynamic";
export const metadata = { title: "登录 neon cat", robots: { index: false, follow: false } };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo: requestedReturnTo } = await searchParams;
  let data;
  try {
    const config = getSdkConfiguration();
    const returnTo = validateReturnTo(requestedReturnTo, config.manifest);
    data = { config, returnTo };
  } catch (error) {
    const invalidTarget = error instanceof IntegrationError && error.code === "INVALID_RETURN_TO";
    return (
      <AuthFrame
        title={invalidTarget ? "登录返回地址无效" : "登录暂时不可用"}
        currentPage="/login"
        action={
          <a
            href={authRetryHref("/login", invalidTarget ? undefined : requestedReturnTo)}
            className={buttonVariants({ variant: "primary" })}
          >
            重新打开登录页
          </a>
        }
      >
        <p role="alert">
          {invalidTarget ? "重新登录后将进入默认页面。" : "暂时无法加载认证配置，请稍后重试。"}
        </p>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame
      title="登录 neon cat"
      currentPage="/login"
      renderActions={(navigation) => (
        <SdkControls
          config={data.config.publicConfig}
          returnTo={data.returnTo}
          secondaryActions={navigation}
        />
      )}
    >
      <p>首次登录后，请确认邮箱并填写博客昵称。</p>
    </AuthFrame>
  );
}
