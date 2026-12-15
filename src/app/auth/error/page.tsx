import { AuthFrame } from "@/components/Auth/AuthFrame";
import { SdkSessionCheck } from "@/components/Auth/SdkAuth";
import { buttonVariants } from "@/components/ui/button";
import { getSdkConfiguration } from "@/lib/auth/sdk/config";

const errorMessages = new Map([
  ["ACCOUNT_CONFLICT", "此用户中心账号无法关联已有资料。请返回登录，使用原先关联的用户中心账号。"],
  ["ENVIRONMENT_MISMATCH", "认证环境暂时不匹配，请稍后重新发起登录。"],
  ["LOGIN_UNAVAILABLE", "暂时无法启动用户中心登录，请稍后重试。"],
]);

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>;
}) {
  const { code } = await searchParams;
  if (code === "SIGN_OUT_UNCONFIRMED") {
    let config;
    try {
      config = getSdkConfiguration().publicConfig;
    } catch {
      return (
        <AuthFrame
          title="认证未完成"
          showNavigation={false}
          action={
            <a
              href="/auth/error?code=SIGN_OUT_UNCONFIRMED"
              className={buttonVariants({ variant: "primary" })}
            >
              重新打开会话核验
            </a>
          }
        >
          <p role="alert">退出尚未确认，暂时无法检查会话。请稍后重试。</p>
        </AuthFrame>
      );
    }

    return (
      <AuthFrame title="认证未完成" showNavigation={false}>
        <SdkSessionCheck config={config} />
      </AuthFrame>
    );
  }

  const message =
    errorMessages.get(typeof code === "string" ? code : "") ?? "认证未完成，请返回登录页重新发起。";
  return (
    <AuthFrame title="认证未完成" primaryLink="/login">
      <p role="alert">{message}</p>
    </AuthFrame>
  );
}
