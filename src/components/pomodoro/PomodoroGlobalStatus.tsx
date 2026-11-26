"use client";

import { AlertTriangle, CirclePause, Timer } from "lucide-react";
import { usePathname } from "next/navigation";
import { StyledLink } from "@/components/ui/styled-link";
import { usePomodoroState } from "@/providers/PomodoroProvider";
import { cn } from "@/lib/utils";
import { formatMs, phaseLabel } from "@/utils/timeUtils";

export default function PomodoroGlobalStatus({
  prefetch,
  className,
}: {
  prefetch?: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const { lifecycle, state, outbox, storageError } = usePomodoroState();

  if (lifecycle === "signed_out" || pathname === "/tomato") return null;

  const isActive = lifecycle === "ready" && state.run !== "stopped";
  const hasSyncError = outbox.some(
    (item) => item.status === "failed" || item.status === "conflict"
  );
  const hasError = Boolean(storageError || hasSyncError);
  const phaseIconClassName = state.phase === "focus" ? "text-destructive!" : "text-status-success!";
  const statusText =
    lifecycle === "hydrating"
      ? "番茄钟状态恢复中"
      : state.run === "paused"
        ? `${phaseLabel(state)}已暂停，剩余 ${formatMs(state.remainingMs)}`
        : state.run === "running"
          ? `${phaseLabel(state)}，剩余 ${formatMs(state.remainingMs)}`
          : "打开番茄钟";

  return (
    <StyledLink
      size="lg"
      href="/tomato"
      prefetch={prefetch}
      aria-label={hasError ? `${statusText}，有需要处理的同步问题` : statusText}
      className={cn(
        "relative mr-4 text-pomodoro! no-underline hover:bg-pomodoro/10! hover:no-underline",
        className
      )}
    >
      {state.run === "paused" && lifecycle === "ready" ? (
        <CirclePause aria-hidden="true" className={phaseIconClassName} size="18" />
      ) : (
        <Timer aria-hidden="true" className={phaseIconClassName} size="18" />
      )}
      {isActive ? (
        <span className="hidden items-center gap-2 whitespace-nowrap xl:flex @max-[72rem]:hidden">
          <time
            className="font-mono text-lg"
            dateTime={`PT${Math.ceil(state.remainingMs / 1000)}S`}
          >
            {formatMs(state.remainingMs)}
          </time>
          {state.run === "paused" ? <span>已暂停</span> : null}
        </span>
      ) : null}
      {hasError ? (
        <span
          className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-destructive text-white"
          title="番茄钟有需要处理的同步问题"
        >
          <AlertTriangle aria-hidden="true" size={14} />
          <span className="sr-only">有需要处理的同步问题</span>
        </span>
      ) : null}
    </StyledLink>
  );
}
