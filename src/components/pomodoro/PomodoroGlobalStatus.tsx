"use client";

import { AlertTriangle, CirclePause, CirclePlay, Coffee, Timer } from "lucide-react";
import { usePathname } from "next/navigation";
import { StyledLink } from "@/components/ui/styled-link";
import { Tooltip } from "@/components/ui/tooltip";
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
  const phase = phaseLabel(state);
  const StatusIcon = !isActive
    ? Timer
    : state.run === "paused"
      ? CirclePause
      : state.phase === "focus"
        ? CirclePlay
        : Coffee;
  const statusText =
    lifecycle === "hydrating"
      ? "番茄钟状态恢复中"
      : state.run === "paused"
        ? `${phase}已暂停，剩余 ${formatMs(state.remainingMs)}`
        : state.run === "running"
          ? `${phase}，剩余 ${formatMs(state.remainingMs)}`
          : "打开番茄钟";
  const label = hasError ? `${statusText}，有需要处理的同步问题` : statusText;

  return (
    <Tooltip content={label}>
      <StyledLink
        size="lg"
        href="/tomato"
        prefetch={prefetch}
        aria-label={label}
        className={cn("relative mr-4 no-underline hover:no-underline", className)}
      >
        <StatusIcon aria-hidden="true" />
        {isActive ? (
          <span className="hidden items-center gap-2 whitespace-nowrap @min-[72rem]:flex">
            <span>{phase}</span>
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
          <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-status-error text-status-error-fg">
            <AlertTriangle aria-hidden="true" />
            <span className="sr-only">有需要处理的同步问题</span>
          </span>
        ) : null}
      </StyledLink>
    </Tooltip>
  );
}
