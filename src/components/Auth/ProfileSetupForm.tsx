"use client";
import { useId, useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";

type Payload = {
  action: "complete-profile" | "confirm-email";
  username?: string;
  emailConfirmed: true;
  emailSnapshotDigest: string;
  returnTo?: string;
};

type Feedback = { kind: "success" | "error" | "login"; message: string };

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
  action = "complete-profile",
  showEmail = true,
  returnTo,
  submit,
}: {
  email: string;
  emailDigest: string;
  action?: Payload["action"];
  showEmail?: boolean;
  returnTo?: string;
  submit?: (payload: Payload) => Promise<{ returnTo: string }>;
}) {
  const usernameId = useId();
  const [username, setUsername] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const nicknameError = action === "complete-profile" ? getNicknameError(username) : null;
  const showNicknameError = username !== "" && nicknameError !== null;
  const loginRequired = feedback?.kind === "login";
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !confirmed || nicknameError || loginRequired) return;
    setPending(true);
    setFeedback(null);
    const payload: Payload = {
      action,
      emailConfirmed: true,
      emailSnapshotDigest: emailDigest,
      ...(action === "complete-profile"
        ? { username, ...(returnTo === undefined ? {} : { returnTo }) }
        : {}),
    };
    try {
      if (submit) {
        const result = await submit(payload);
        setFeedback({
          kind: "success",
          message: result.returnTo ? "资料已在本地演示中保存。" : "操作完成。",
        });
        return;
      }
      const response = await fetch("/api/account/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        if (response.status === 401) {
          setFeedback({ kind: "login", message: "登录会话已失效，请重新登录后再确认资料。" });
          return;
        }
        setFeedback({
          kind: "error",
          message:
            response.status === 409
              ? "邮箱或资料已变化，请刷新后重新确认。"
              : response.status === 429
                ? "请求过于频繁，请稍后再试。"
                : response.status === 403
                  ? "初始化尚未完成，或当前身份不能执行此操作。"
                  : "暂时无法保存，请稍后重试。",
        });
        return;
      }
      const result = (await response.json()) as { data?: { returnTo?: string } };
      if (!result.data?.returnTo) throw Error("INVALID_RESPONSE");
      window.location.assign(result.data.returnTo);
    } catch {
      setFeedback({ kind: "error", message: "暂时无法保存，请稍后重试。" });
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={onSubmit} aria-busy={pending} className="flex flex-col gap-4">
      {showEmail ? (
        <p>
          当前认证邮箱：<strong>{email}</strong>
        </p>
      ) : null}
      {action === "complete-profile" ? (
        <div>
          <label htmlFor={usernameId}>博客昵称</label>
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
      <label className="flex items-start gap-2">
        <Checkbox
          checked={confirmed}
          onCheckedChange={(value) => setConfirmed(value === true)}
          disabled={pending}
        />
        我确认将此邮箱保存为博客联系邮箱
      </label>
      <Button
        type="submit"
        disabled={!confirmed || nicknameError !== null || loginRequired}
        loading={pending}
      >
        {action === "complete-profile" ? "完成博客资料" : "确认当前邮箱"}
      </Button>
      {feedback ? (
        <p role={feedback.kind === "success" ? "status" : "alert"}>{feedback.message}</p>
      ) : null}
      {loginRequired ? (
        <a
          href={returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : "/login"}
          className={buttonVariants()}
        >
          重新登录
        </a>
      ) : null}
    </form>
  );
}
