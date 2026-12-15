"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { parseRetryAfter, withAuthRequestTimeout } from "@/lib/auth/sdk/client-feedback";
import { cn } from "@/lib/utils";

type Payload = {
  action: "complete-profile" | "confirm-email";
  username?: string;
  emailConfirmed: true;
  emailSnapshotDigest: string;
  returnTo?: string;
};

export type ProfileSnapshot = {
  email: string;
  emailDigest: string;
  profile: { username: string; contactEmail: string } | null;
};

type Feedback =
  | {
      kind: "success" | "read" | "error" | "reload" | "checked-unknown";
      message: string;
    }
  | { kind: "link" | "continue"; message: string; label: string; href: string };
type FocusTarget = "checkbox" | "summary" | "submit" | "reload" | "link";
const navigationFeedbackMs = 618;
const setupEndpoint = "/api/account/setup";

interface ProfileSetupFormProps {
  email: string;
  emailDigest: string;
  accountBinding?: string;
  action?: Payload["action"];
  showEmail?: boolean;
  emailDisclosure?: { initiallyOpen: boolean };
  returnTo?: string;
  submit?: (
    payload: Payload
  ) => Promise<{ returnTo: string; snapshot?: ProfileSnapshot } | { conflict: true }>;
  reloadProfile?: () => void | ProfileSnapshot | Promise<void | ProfileSnapshot>;
  onProfileRead?: (snapshot: ProfileSnapshot) => void;
}

function getNicknameError(username: string) {
  const name = username.trim();
  if (!name) return "请填写博客昵称。";
  if (Array.from(name).length > 64) return "博客昵称最多 64 个字符。";
  if (/\p{Cc}/u.test(name)) return "博客昵称不能包含控制字符。";
  return null;
}

export function ProfileSetupForm({
  email,
  emailDigest,
  accountBinding,
  action = "complete-profile",
  showEmail = true,
  emailDisclosure,
  returnTo,
  submit,
  reloadProfile,
  onProfileRead,
}: ProfileSetupFormProps) {
  const usernameId = useId();
  const checkboxRef = useRef<HTMLElement>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const reloadRef = useRef<HTMLButtonElement>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const unconfirmedSubmit = useRef<Payload | null>(null);
  const [username, setUsername] = useState("");
  const [confirmedDigest, setConfirmedDigest] = useState<string | null>(null);
  const [activity, setActivity] = useState<"submit" | "reload" | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<{ sourceDigest: string; snapshot: ProfileSnapshot } | null>(
    null
  );
  if (loaded && loaded.sourceDigest !== emailDigest) setLoaded(null);
  const currentSnapshot = loaded?.sourceDigest === emailDigest ? loaded.snapshot : null;
  const currentDigest = currentSnapshot?.emailDigest ?? emailDigest;
  const currentEmail = currentSnapshot?.email ?? email;
  const initiallyOpen = emailDisclosure?.initiallyOpen ?? false;
  const [disclosure, setDisclosure] = useState({
    emailDigest: currentDigest,
    initiallyOpen,
    open: initiallyOpen,
  });
  if (disclosure.emailDigest !== currentDigest || disclosure.initiallyOpen !== initiallyOpen) {
    setDisclosure({
      emailDigest: currentDigest,
      initiallyOpen,
      open: initiallyOpen || focusTarget === "checkbox",
    });
  }
  const completeProfile = action === "complete-profile";
  const nicknameError = completeProfile ? getNicknameError(username) : null;
  const showNicknameError = username !== "" && nicknameError !== null;
  const recoveryLink = feedback?.kind === "link" || feedback?.kind === "continue" ? feedback : null;
  const canReload = feedback?.kind === "reload" || feedback?.kind === "checked-unknown";
  const confirmed = confirmedDigest === currentDigest;
  const pending = activity === "submit";
  const reloadPending = activity === "reload";
  const blocked =
    feedback?.kind === "reload" || recoveryLink !== null || reloadPending || redirectTo !== null;
  const setupHref = returnTo
    ? `/auth/setup?returnTo=${encodeURIComponent(returnTo)}`
    : "/auth/setup";
  const bindingHeaders: HeadersInit = accountBinding
    ? { "X-Feline-Profile-Binding": accountBinding }
    : {};

  useEffect(() => () => controllerRef.current?.abort(), []);

  useEffect(() => {
    if (pending || reloadPending) return;
    if (!focusTarget) return;
    const target = {
      checkbox: checkboxRef.current,
      summary: summaryRef.current,
      submit: emailDisclosure && !disclosure.open ? summaryRef.current : submitRef.current,
      reload: reloadRef.current,
      link: linkRef.current,
    }[focusTarget];
    target?.focus();
    setFocusTarget(null);
  }, [focusTarget, pending, reloadPending, emailDisclosure, disclosure.open]);

  useEffect(() => {
    if (retryAt === null) return;
    const timeout = window.setTimeout(
      () => {
        setRetryAt(null);
        setFeedback((current) =>
          current?.kind === "error" ? { kind: "read", message: "可以重试提交。" } : current
        );
      },
      Math.max(0, retryAt - Date.now())
    );
    return () => window.clearTimeout(timeout);
  }, [retryAt]);

  useEffect(() => {
    if (!redirectTo) return;
    const timeout = window.setTimeout(
      () => window.location.assign(redirectTo),
      navigationFeedbackMs
    );
    return () => window.clearTimeout(timeout);
  }, [redirectTo]);

  function setDisclosureOpen(open: boolean) {
    setDisclosure((current) => (current.open === open ? current : { ...current, open }));
  }

  function reportReload(message: string) {
    setConfirmedDigest(null);
    setFeedback({ kind: "reload", message });
    setFocusTarget("reload");
  }

  function reportReadFailure() {
    reportReload(
      unconfirmedSubmit.current
        ? "保存结果仍未确认，暂时无法重新读取资料，请重试。"
        : "暂时无法重新读取资料，请重试。"
    );
  }

  function reportSuccess(message: string) {
    unconfirmedSubmit.current = null;
    setConfirmedDigest(null);
    if (emailDisclosure) {
      setDisclosureOpen(false);
      setFocusTarget("summary");
    }
    setFeedback({ kind: "success", message });
  }

  function reportLink(
    message: string,
    label: string,
    href: string,
    kind: "link" | "continue" = "link"
  ) {
    setFeedback({ kind, message, label, href });
    setFocusTarget("link");
  }

  function reportResponseFailure(response: Response, reading: boolean) {
    const code = response.headers?.get("X-Auth-Code");
    const uncertainty = unconfirmedSubmit.current ? "原提交结果仍未确认。" : "";
    if (response.status === 401) {
      const target = completeProfile ? returnTo : "/profile";
      reportLink(
        uncertainty + "登录会话已失效，请重新登录后再确认资料。",
        "重新登录",
        target ? `/login?returnTo=${encodeURIComponent(target)}` : "/login"
      );
    } else if (response.status === 409 && code === "ACCOUNT_CHANGED") {
      setConfirmedDigest(null);
      reportLink(
        uncertainty + "当前登录账号与此页面不一致，请重新打开页面。",
        "重新打开页面",
        completeProfile ? setupHref : "/profile"
      );
    } else if (response.status === 409) {
      reportReload(uncertainty + "邮箱或资料已变化，请重新读取后确认。");
    } else if (response.status === 403 && code === "INITIALIZATION_PENDING") {
      reportReload(uncertainty + "初始化尚未完成，请稍后重新读取资料。");
    } else if (response.status === 403 && code === "PROFILE_REQUIRED") {
      reportLink("请先完成博客资料。", "前往资料确认页", "/auth/setup");
    } else if (response.status === 403 && code === "ORIGIN_REJECTED") {
      reportLink(
        "此页面发出的请求未通过验证，请重新打开页面。",
        "重新打开页面",
        completeProfile ? setupHref : "/profile"
      );
    } else if (response.status === 400 && code === "INVALID_RETURN_TO") {
      reportLink("资料确认返回地址无效。", "重新打开资料确认页", "/auth/setup");
    } else if (reading) {
      reportReadFailure();
    } else if (response.status === 429) {
      const until = parseRetryAfter(response.headers?.get("Retry-After") ?? null);
      setRetryAt(until ?? null);
      setFeedback({
        kind: "error",
        message:
          until === undefined
            ? "请求过于频繁，请稍后再试。"
            : `请求过于频繁，请等待 ${Math.ceil((until - Date.now()) / 1000)} 秒后再试。`,
      });
      setFocusTarget("submit");
    } else if (response.status === 400 || response.status === 415) {
      reportReload("提交的资料格式无效，请重新读取并核对资料。");
    } else {
      setFeedback({ kind: "error", message: "暂时无法保存，请重试。" });
      setFocusTarget("submit");
    }
  }

  function beginActivity(next: "submit" | "reload") {
    if (controllerRef.current) return null;
    const controller = new AbortController();
    controllerRef.current = controller;
    setActivity(next);
    setFocusTarget(null);
    return controller;
  }

  function endActivity(controller: AbortController) {
    if (controllerRef.current === controller) controllerRef.current = null;
    if (!controller.signal.aborted) setActivity(null);
  }

  function applySnapshot(snapshot: ProfileSnapshot) {
    setLoaded({ sourceDigest: emailDigest, snapshot });
    onProfileRead?.(snapshot);
  }

  async function onReload() {
    const controller = beginActivity("reload");
    if (!controller) return;
    try {
      const result = await withAuthRequestTimeout(controller.signal, async (signal) => {
        if (reloadProfile) return { snapshot: await reloadProfile() };
        const response = await fetch(`${setupEndpoint}?action=${action}`, {
          cache: "no-store",
          redirect: "error",
          headers: bindingHeaders,
          signal,
        });
        if (!response.ok) return { response };
        const snapshot = ((await response.json()) as { data?: ProfileSnapshot }).data;
        if (
          typeof snapshot?.email !== "string" ||
          typeof snapshot.emailDigest !== "string" ||
          !/^[a-f0-9]{64}$/.test(snapshot.emailDigest) ||
          (snapshot.profile !== null &&
            (typeof snapshot.profile?.username !== "string" ||
              typeof snapshot.profile.contactEmail !== "string"))
        )
          throw Error("INVALID_PROFILE_SNAPSHOT");
        return { snapshot };
      });
      if (controller.signal.aborted) return;
      if (result.response) {
        reportResponseFailure(result.response, true);
        return;
      }
      const snapshot = result.snapshot;
      if (snapshot) applySnapshot(snapshot);
      setConfirmedDigest(null);

      const submitted = unconfirmedSubmit.current;
      const intentMatches =
        snapshot &&
        submitted &&
        snapshot.profile &&
        snapshot.emailDigest === submitted.emailSnapshotDigest &&
        snapshot.profile.contactEmail === snapshot.email &&
        (!completeProfile || snapshot.profile.username === submitted.username?.trim());
      if (completeProfile && snapshot?.profile) {
        unconfirmedSubmit.current = null;
        reportLink(
          intentMatches
            ? "当前资料已与刚才提交的内容一致。"
            : submitted
              ? "当前账号已有博客资料，原提交结果仍未确认。"
              : "当前账号已有博客资料。",
          intentMatches ? "继续" : "查看账号资料",
          intentMatches ? (returnTo ?? "/profile") : "/profile",
          "continue"
        );
        return;
      }
      if (intentMatches) {
        reportSuccess("当前博客联系邮箱已确认。");
        return;
      }
      setFeedback(
        submitted
          ? { kind: "checked-unknown", message: "资料已重新读取，原提交结果仍未确认。" }
          : { kind: "read", message: "资料已重新读取。" }
      );
      if (emailDisclosure) setDisclosureOpen(true);
      setFocusTarget("checkbox");
    } catch {
      if (!controller.signal.aborted) reportReadFailure();
    } finally {
      endActivity(controller);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed || nicknameError || blocked || (retryAt !== null && retryAt > Date.now()))
      return;
    const controller = beginActivity("submit");
    if (!controller) return;
    setRetryAt(null);
    setFeedback(null);
    const payload: Payload = {
      action,
      emailConfirmed: true,
      emailSnapshotDigest: currentDigest,
      ...(completeProfile ? { username, ...(returnTo === undefined ? {} : { returnTo }) } : {}),
    };
    try {
      if (submit) {
        const result = await withAuthRequestTimeout(controller.signal, () => submit(payload));
        if (controller.signal.aborted) return;
        if ("conflict" in result) {
          reportReload("邮箱或资料已变化，请重新读取后确认。");
          return;
        }
        if (result.snapshot) applySnapshot(result.snapshot);
        reportSuccess(
          completeProfile ? "资料已在本地演示中保存。" : "博客联系邮箱已在本地演示中确认。"
        );
        return;
      }
      const { response, result } = await withAuthRequestTimeout(
        controller.signal,
        async (signal) => {
          const response = await fetch(setupEndpoint, {
            method: "POST",
            cache: "no-store",
            redirect: "error",
            headers: { ...bindingHeaders, "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal,
          });
          if (response.status >= 500) throw Error("PROFILE_RESULT_UNKNOWN");
          const result = response.ok
            ? ((await response.json()) as {
                data?: { returnTo?: string; user?: { email?: string; username?: string } };
              })
            : null;
          return { response, result };
        }
      );
      if (controller.signal.aborted) return;
      if (!response.ok) {
        reportResponseFailure(response, false);
        return;
      }
      const target = result?.data?.returnTo;
      if (typeof target !== "string" || !/^\/(?![\/\\])/.test(target))
        throw Error("INVALID_RESPONSE");
      const user = result?.data?.user;
      if (typeof user?.email !== "string" || typeof user.username !== "string")
        throw Error("INVALID_RESPONSE");
      if (completeProfile && (user.username !== username.trim() || user.email !== currentEmail)) {
        unconfirmedSubmit.current = null;
        setConfirmedDigest(null);
        reportLink("当前账号已有其他博客资料。", "查看账号资料", "/profile", "continue");
        return;
      }
      if (!completeProfile && onProfileRead) {
        if (user.email !== currentEmail) throw Error("INVALID_RESPONSE");
        applySnapshot({
          email: currentEmail,
          emailDigest: currentDigest,
          profile: { contactEmail: user.email, username: user.username },
        });
      } else {
        setRedirectTo(target);
      }
      reportSuccess(completeProfile ? "博客资料已保存。" : "博客联系邮箱已确认。");
    } catch {
      if (!controller.signal.aborted) {
        unconfirmedSubmit.current = payload;
        reportReload("保存结果尚未确认，请重新读取资料。");
      }
    } finally {
      endActivity(controller);
    }
  }

  const fields = (
    <>
      {showEmail || completeProfile ? (
        <div
          className={cn(
            "grid items-start gap-panel-gap-default",
            showEmail && completeProfile && "@min-[24rem]/profile-setup:grid-cols-2"
          )}
        >
          {showEmail ? (
            <p className="grid min-w-0 gap-panel-gap-compact">
              <span className="text-sm">当前认证邮箱：</span>
              <strong className="wrap-anywhere">{currentEmail}</strong>
            </p>
          ) : null}
          {completeProfile ? (
            <div className="grid min-w-0 gap-panel-gap-compact">
              <label htmlFor={usernameId} className="text-sm">
                博客昵称
              </label>
              <Input
                id={usernameId}
                aria-describedby={showNicknameError ? `${usernameId}-error` : `${usernameId}-help`}
                aria-invalid={showNicknameError || undefined}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
                autoComplete="nickname"
                disabled={pending}
              />
              {showNicknameError ? (
                <p id={`${usernameId}-error`} role="alert" className="text-sm">
                  {nicknameError}
                </p>
              ) : (
                <p id={`${usernameId}-help`} className="text-sm">
                  填写 1 至 64 个字符。
                </p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
      <label className="flex items-start gap-panel-gap-default">
        <Checkbox
          ref={checkboxRef}
          checked={confirmed}
          onCheckedChange={(value) => setConfirmedDigest(value === true ? currentDigest : null)}
          disabled={pending || blocked}
        />
        我确认将此邮箱保存为博客联系邮箱
      </label>
      <Button
        ref={submitRef}
        type="submit"
        disabled={!confirmed || nicknameError !== null || blocked || retryAt !== null}
        loading={pending}
        focusableWhenDisabled={pending || retryAt !== null || redirectTo !== null}
        reserveLoadingIcon
      >
        {completeProfile ? "完成博客资料" : "确认当前邮箱"}
      </Button>
    </>
  );

  return (
    <form
      onSubmit={onSubmit}
      aria-busy={pending || reloadPending}
      className="@container/profile-setup flex min-w-0 flex-col gap-panel-gap-comfortable"
    >
      {emailDisclosure ? (
        <details
          className="min-w-0"
          open={disclosure.open}
          onToggle={(event) => setDisclosureOpen(event.currentTarget.open)}
        >
          <summary
            ref={summaryRef}
            className="w-fit cursor-pointer rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            重新确认联系邮箱
          </summary>
          <div className="mt-3 flex min-w-0 flex-col gap-panel-gap-comfortable">{fields}</div>
        </details>
      ) : (
        fields
      )}
      {feedback ? (
        <p role={["success", "read", "continue"].includes(feedback.kind) ? "status" : "alert"}>
          {feedback.message}
        </p>
      ) : null}
      {canReload ? (
        <Button
          ref={reloadRef}
          type="button"
          loading={reloadPending}
          disabled={pending}
          focusableWhenDisabled
          reserveLoadingIcon
          onClick={onReload}
        >
          重新读取资料
        </Button>
      ) : null}
      {recoveryLink ? (
        <a ref={linkRef} href={recoveryLink.href} className={buttonVariants()}>
          {recoveryLink.label}
        </a>
      ) : null}
    </form>
  );
}
