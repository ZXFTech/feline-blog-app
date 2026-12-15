"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import type { PublicConfig } from "@user-center/next-better-auth/public";
import { Button } from "@/components/ui/button";
import { StyledLink } from "@/components/ui/styled-link";
import {
  AUTH_SLOW_FEEDBACK_MS,
  AuthRequestError,
  createAuthFeedbackClient,
} from "@/lib/auth/sdk/client-feedback";

type SessionStatus = "active" | "absent";
type AuthActionResult = { message?: string; redirectTo?: string; session?: SessionStatus };
type RunAction = (signal: AbortSignal) => Promise<AuthActionResult | void>;
type Activity =
  | { kind: "pending"; label: string; message: string }
  | { kind: "redirecting"; label: string; message: string; recovery?: true };
type ActionFeedback = { kind: "alert" | "status"; message: string };
type Cooldown = { message: string; retryAt: number };
type ActiveRequest = { controller: AbortController; unconfirmedSignOut: boolean };
type ActionLayout = "stacked" | "inline";

const REDIRECT_RECOVERY_MS = 5_000;
const LOGIN_REDIRECT_RECOVERY_MS = 10_000;

const actionCopy = {
  login: {
    pending: "正在获取登录地址…",
    redirecting: "正在前往用户中心…",
    stalled: "用户中心尚未打开",
    failure: "暂时无法打开用户中心登录，请重新发起。",
    rateLimited: "登录请求过于频繁。",
  },
  signOut: {
    pending: "正在退出当前平台…",
    slow: "仍在等待退出结果…",
    redirecting: "已退出当前平台，正在打开登录页…",
    failure: "退出尚未确认，请主动检查会话状态。",
    rateLimited: "退出请求过于频繁。",
  },
  checkSession: {
    pending: "正在检查会话状态…",
    slow: "仍在等待当前平台的会话状态…",
    redirecting: "正在跳转…",
    failure: "暂时无法检查会话，请重新检查。",
    rateLimited: "会话检查过于频繁。",
  },
  default: {
    pending: "正在处理…",
    slow: "仍在等待处理结果…",
    redirecting: "正在跳转…",
    failure: "操作未完成，请稍后重新发起。",
    rateLimited: "操作过于频繁。",
  },
};

interface AuthAction {
  label: string;
  onAction: RunAction;
  kind?: keyof typeof actionCopy;
  disabled?: boolean;
  variant?: ComponentProps<typeof Button>["variant"];
  failureMessage?: string;
}

function AuthActions({
  actions,
  layout,
  secondaryActions,
  initialSignOutUnconfirmed = false,
  loginHref = null,
  activeSessionHref,
}: {
  actions: AuthAction[];
  layout: ActionLayout;
  secondaryActions?: ReactNode;
  initialSignOutUnconfirmed?: boolean;
  loginHref?: string | null;
  activeSessionHref?: string;
}) {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);
  const [signOutUnconfirmed, setSignOutUnconfirmed] = useState(initialSignOutUnconfirmed);
  const [session, setSession] = useState<SessionStatus>();
  const [cooldowns, setCooldowns] = useState<Record<string, Cooldown>>({});
  const activeRequest = useRef<ActiveRequest | null>(null);

  useLayoutEffect(() => {
    function restoreFromHistory(event: PageTransitionEvent) {
      if (!event.persisted) return;
      const request = activeRequest.current;
      if (request?.unconfirmedSignOut) setSignOutUnconfirmed(true);
      request?.controller.abort();
      activeRequest.current = null;
      setActivity(null);
    }
    window.addEventListener("pageshow", restoreFromHistory);
    return () => {
      window.removeEventListener("pageshow", restoreFromHistory);
      activeRequest.current?.controller.abort();
      activeRequest.current = null;
    };
  }, []);

  useEffect(() => {
    const next = Math.min(...Object.values(cooldowns).map(({ retryAt }) => retryAt));
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(
      () => {
        const now = Date.now();
        setCooldowns((current) =>
          Object.fromEntries(Object.entries(current).filter(([, { retryAt }]) => retryAt > now))
        );
      },
      Math.min(Math.max(0, next - Date.now()), 2 ** 31 - 1)
    );
    return () => clearTimeout(timer);
  }, [cooldowns]);

  function blocked(action: AuthAction) {
    return (
      action.disabled || (action.kind === "signOut" && (signOutUnconfirmed || session === "absent"))
    );
  }

  async function run(action: AuthAction) {
    if (blocked(action) || activeRequest.current || cooldowns[action.label]) return;
    const controller = new AbortController();
    const request: ActiveRequest = { controller, unconfirmedSignOut: action.kind === "signOut" };
    activeRequest.current = request;
    const copy = actionCopy[action.kind ?? "default"];
    setFeedback(null);
    setActivity({ kind: "pending", label: action.label, message: copy.pending });
    const slow =
      "slow" in copy
        ? setTimeout(() => {
            if (activeRequest.current === request) {
              setActivity({ kind: "pending", label: action.label, message: copy.slow });
            }
          }, AUTH_SLOW_FEEDBACK_MS)
        : undefined;
    if (slow !== undefined) {
      controller.signal.addEventListener("abort", () => clearTimeout(slow), { once: true });
    }
    let navigating = false;

    try {
      const result = await action.onAction(controller.signal);
      if (activeRequest.current !== request) return;
      request.unconfirmedSignOut = false;
      if (result?.session) {
        setSession(result.session);
        setSignOutUnconfirmed(false);
      }
      if (result?.redirectTo) {
        navigating = true;
        setActivity({ kind: "redirecting", label: action.label, message: copy.redirecting });
        const offerRecovery = () => {
          if (activeRequest.current !== request) return;
          setActivity({
            kind: "redirecting",
            label: action.label,
            message:
              action.kind === "login"
                ? actionCopy.login.stalled
                : result.session === "absent"
                  ? "已退出当前平台。登录页尚未打开。"
                  : "目标页面尚未打开。",
            recovery: true,
          });
        };
        try {
          window.location.assign(result.redirectTo);
          const recoveryTimer = setTimeout(
            offerRecovery,
            action.kind === "login" ? LOGIN_REDIRECT_RECOVERY_MS : REDIRECT_RECOVERY_MS
          );
          controller.signal.addEventListener("abort", () => clearTimeout(recoveryTimer), {
            once: true,
          });
        } catch {
          offerRecovery();
        }
      } else if (result?.message) {
        setFeedback({ kind: "status", message: result.message });
      }
    } catch (error) {
      if (activeRequest.current !== request) return;
      if (error instanceof AuthRequestError && error.status === 429) {
        const { retryAt } = error;
        if (retryAt === undefined) {
          setFeedback({ kind: "alert", message: copy.rateLimited + "请稍后重试。" });
        } else {
          const seconds = Math.max(1, Math.ceil((retryAt - Date.now()) / 1000));
          const message = `${copy.rateLimited}请等待 ${seconds} 秒后重试。`;
          setCooldowns((current) => ({ ...current, [action.label]: { message, retryAt } }));
        }
      } else if (action.kind === "signOut" && !action.failureMessage) {
        setSignOutUnconfirmed(true);
      } else {
        setFeedback({ kind: "alert", message: action.failureMessage ?? copy.failure });
      }
    } finally {
      clearTimeout(slow);
      if (!navigating && activeRequest.current === request) {
        activeRequest.current = null;
        setActivity(null);
      }
    }
  }

  const status = activity?.message ?? (feedback?.kind === "status" ? feedback.message : null);
  const statusInButton = actions.some(
    (action) => action.kind === "login" && activity?.label === action.label
  );
  const redirectRecovery = activity?.kind === "redirecting" && activity.recovery;
  const alert = [
    signOutUnconfirmed ? actionCopy.signOut.failure : null,
    feedback?.kind === "alert" ? feedback.message : null,
    ...Object.values(cooldowns).map(({ message }) => message),
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex w-full min-w-0 flex-col gap-[var(--spacing-panel-gap-default)]">
      <div
        className={
          layout === "inline"
            ? "flex flex-wrap items-start gap-[var(--spacing-panel-gap-default)]"
            : "flex flex-col items-start gap-[var(--spacing-panel-gap-default)]"
        }
      >
        {actions.map((action) => {
          const currentActivity = activity?.label === action.label ? activity : null;
          const cooldown = cooldowns[action.label];
          const label = currentActivity?.message ?? (cooldown ? "等待重试" : action.label);

          return (
            <Button
              key={action.label}
              loading={currentActivity !== null}
              reserveLoadingIcon={action.kind !== "login"}
              disabled={blocked(action) || activity !== null || Boolean(cooldown)}
              focusableWhenDisabled={!action.disabled}
              variant={action.variant}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-65"
              onClick={() => void run(action)}
            >
              {action.kind === "login" ? label : action.label}
            </Button>
          );
        })}
        {secondaryActions}
      </div>
      {alert ? <p role="alert">{alert}</p> : null}
      <p
        role={status ? "status" : undefined}
        aria-live="polite"
        aria-atomic="true"
        className={
          !status || statusInButton || (activity && !redirectRecovery)
            ? "sr-only"
            : undefined
        }
      >
        {status}
      </p>
      {session === "absent" &&
      loginHref &&
      (activity?.kind !== "redirecting" || redirectRecovery) ? (
        <StyledLink href={loginHref} variant="primary" className="self-start">
          前往登录
        </StyledLink>
      ) : null}
      {session === "active" && activeSessionHref ? (
        <StyledLink href={activeSessionHref} variant="primary" className="self-start">
          账号与安全
        </StyledLink>
      ) : null}
      {redirectRecovery && session !== "absent" ? (
        <Button variant="primary" className="self-start" onClick={() => window.location.reload()}>
          重新打开登录页
        </Button>
      ) : null}
    </div>
  );
}

export function AuthActionButton(action: AuthAction) {
  const failureMessage =
    action.failureMessage ??
    (action.label.includes("退出") ? actionCopy.signOut.failure : undefined);
  return <AuthActions actions={[{ ...action, failureMessage }]} layout="stacked" />;
}

export function SessionActions({
  signOut,
  checkSession,
  signOutDisabled,
  initialSignOutUnconfirmed,
  loginHref = "/login",
  activeSessionHref,
  layout = "inline",
}: {
  signOut?: RunAction;
  checkSession: RunAction;
  signOutDisabled?: boolean;
  initialSignOutUnconfirmed?: boolean;
  loginHref?: string | null;
  activeSessionHref?: string;
  layout?: ActionLayout;
}) {
  const actions: AuthAction[] = [];
  if (signOut) {
    actions.push({
      kind: "signOut",
      label: "退出当前平台",
      onAction: signOut,
      disabled: signOutDisabled,
    });
  }
  actions.push({ kind: "checkSession", label: "检查会话状态", onAction: checkSession });
  return (
    <AuthActions
      actions={actions}
      layout={layout}
      initialSignOutUnconfirmed={initialSignOutUnconfirmed}
      loginHref={loginHref}
      activeSessionHref={activeSessionHref}
    />
  );
}

async function checkSdkSession(
  config: PublicConfig,
  signal: AbortSignal
): Promise<AuthActionResult> {
  const session = await createAuthFeedbackClient(config).getSession(signal);
  return session
    ? { session: "active", message: "当前平台会话仍有效。" }
    : { session: "absent", message: "当前平台已没有有效会话。" };
}

export function SdkSessionCheck({
  config,
  loginHref,
}: {
  config: PublicConfig;
  loginHref?: string | null;
}) {
  return (
    <SessionActions
      checkSession={(signal) => checkSdkSession(config, signal)}
      initialSignOutUnconfirmed
      loginHref={loginHref}
      activeSessionHref="/profile"
    />
  );
}

export function SdkControls({
  config,
  mode = "login",
  returnTo,
  layout = "stacked",
  secondaryActions,
}: {
  config: PublicConfig;
  mode?: "login" | "logout";
  returnTo?: string;
  layout?: ActionLayout;
  secondaryActions?: ReactNode;
}) {
  if (mode === "logout") {
    return (
      <SessionActions
        layout={layout}
        signOut={async (signal) => {
          await createAuthFeedbackClient(config).signOut(signal);
          return { session: "absent", redirectTo: "/login" };
        }}
        checkSession={(signal) => checkSdkSession(config, signal)}
      />
    );
  }

  return (
    <AuthActions
      key={returnTo}
      layout={secondaryActions ? "inline" : layout}
      secondaryActions={secondaryActions}
      actions={[
        {
          kind: "login",
          label: "使用用户中心登录",
          variant: "primary",
          onAction: async (signal) => {
            const result = await createAuthFeedbackClient(config).startLogin(
              signal,
              returnTo === undefined ? undefined : { returnTo }
            );
            return { redirectTo: result.url };
          },
        },
      ]}
    />
  );
}
