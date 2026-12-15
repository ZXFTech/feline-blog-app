"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { LogOut, UserRound } from "lucide-react";

import { StyledLink } from "@/components/ui/styled-link";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tooltip } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export const UserMenu = ({
  prefetch,
  compact = false,
  showSignOut = true,
  currentPath,
  hasVerifiedSession = false,
}: {
  prefetch?: boolean;
  compact?: boolean;
  showSignOut?: boolean;
  currentPath?: string | null;
  hasVerifiedSession?: boolean;
}) => {
  const { authEnabled, logout, retry, user, authUnavailable, authLoading, canSignOut } = useAuth();
  const [signOutUnconfirmed, setSignOutUnconfirmed] = useState(false);
  const [logoutOrigin, setLogoutOrigin] = useState<"account" | "recovery" | null>(null);
  const accountLink = useRef<HTMLAnchorElement>(null);
  const recoveryTrigger = useRef<HTMLButtonElement>(null);
  const recoveryPanel = useRef<HTMLDivElement>(null);
  const recheckButton = useRef<HTMLButtonElement>(null);
  const focusAfterReplacement = useRef<"account" | "recovery" | null>(null);
  const logoutPending = logoutOrigin !== null;
  const showRecovery =
    signOutUnconfirmed ||
    logoutOrigin === "recovery" ||
    (authUnavailable && logoutOrigin !== "account");
  const linkClassName = compact ? "@max-[72rem]:px-1.5" : undefined;

  useLayoutEffect(() => {
    const pending = focusAfterReplacement.current;
    if (!pending) return;
    focusAfterReplacement.current = null;
    const destination =
      pending === "account"
        ? accountLink.current
        : (recoveryTrigger.current ?? recheckButton.current ?? accountLink.current);
    destination?.focus();
  });

  function retainRecoveryFocus() {
    const active = document.activeElement;
    if (active && (active === recoveryTrigger.current || recoveryPanel.current?.contains(active))) {
      focusAfterReplacement.current = "account";
    }
  }

  function retryIdentity() {
    retry(() => {
      retainRecoveryFocus();
      setSignOutUnconfirmed(false);
    });
  }

  async function signOut(origin: "account" | "recovery", trigger: HTMLElement) {
    setLogoutOrigin(origin);
    try {
      await logout();
      if (origin === "recovery") retainRecoveryFocus();
      setSignOutUnconfirmed(false);
    } catch {
      if (origin === "account" && trigger === document.activeElement) {
        focusAfterReplacement.current = "recovery";
      }
      setSignOutUnconfirmed(true);
    } finally {
      setLogoutOrigin(null);
    }
  }
  if (authEnabled === false) {
    if (!hasVerifiedSession) return null;
    return (
      <StyledLink ref={accountLink} href="/profile" prefetch={prefetch} className={linkClassName}>
        账号与安全
      </StyledLink>
    );
  }

  if (signOutUnconfirmed && !showSignOut) {
    return (
      <StyledLink
        ref={accountLink}
        href="/auth/error?code=SIGN_OUT_UNCONFIRMED"
        className={linkClassName}
      >
        检查会话状态
      </StyledLink>
    );
  }

  if (authUnavailable && !showSignOut) return null;

  if (showRecovery) {
    const message = signOutUnconfirmed
      ? "退出尚未确认，请重新核验会话状态"
      : canSignOut
        ? "身份暂时不可用，请稍后重试"
        : "认证配置暂时不可用，请联系维护者";
    const actions = (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          ref={recheckButton}
          loading={authLoading}
          disabled={logoutPending}
          focusableWhenDisabled={authLoading}
          onClick={retryIdentity}
        >
          重新核验
        </Button>
        {canSignOut && showSignOut ? (
          <Button
            loading={logoutPending}
            disabled={authLoading}
            focusableWhenDisabled={logoutPending}
            onClick={(event) => void signOut("recovery", event.currentTarget)}
          >
            退出当前平台
          </Button>
        ) : null}
      </div>
    );

    if (compact) {
      return (
        <Popover>
          <span role="alert" className="sr-only">
            {message}
          </span>
          <PopoverTrigger
            ref={recoveryTrigger}
            render={<Button variant="warning" className={linkClassName} />}
          >
            {signOutUnconfirmed ? "退出未确认" : canSignOut ? "身份暂不可用" : "认证不可用"}
          </PopoverTrigger>
          <PopoverContent
            ref={recoveryPanel}
            align="end"
            positionerClassName="z-[1000]"
            className="max-w-[calc(100vw-1rem)]"
          >
            <PopoverTitle className="sr-only">会话恢复</PopoverTitle>
            <PopoverDescription>{message}</PopoverDescription>
            {actions}
          </PopoverContent>
        </Popover>
      );
    }

    return (
      <div ref={recoveryPanel} className="flex flex-col gap-2">
        <span role="alert">{message}</span>
        {actions}
      </div>
    );
  }

  if (!user) {
    if (currentPath === "/login") return null;
    return (
      <StyledLink ref={accountLink} href="/login" prefetch={prefetch} className={linkClassName}>
        登录
      </StyledLink>
    );
  }
  if (currentPath === "/profile") return null;

  return (
    <div className={cn("flex items-center gap-3", compact && "@max-[72rem]:gap-1")}>
      <Tooltip content="账号与安全" disabled={!compact}>
        <StyledLink
          ref={accountLink}
          href="/profile"
          aria-label="账号与安全"
          className={cn(linkClassName, compact && "@max-[23rem]:size-[1.8125rem] @max-[23rem]:p-0")}
        >
          {compact ? <UserRound aria-hidden="true" className="hidden @max-[23rem]:block" /> : null}
          <span className={compact ? "@max-[23rem]:hidden" : undefined}>账号与安全</span>
        </StyledLink>
      </Tooltip>
      {showSignOut ? (
        <Tooltip content="退出当前平台" disabled={logoutPending}>
          <Button
            className={cn(
              "profile-container m-0! flex items-center gap-1 text-center",
              compact && "@max-[72rem]:size-[1.8125rem] @max-[72rem]:p-0"
            )}
            aria-label={`退出当前平台：${user.username}`}
            loading={logoutPending}
            focusableWhenDisabled={logoutPending}
            onClick={(event) => void signOut("account", event.currentTarget)}
          >
            {!logoutPending ? <LogOut aria-hidden="true" /> : null}
            <span className={compact ? "max-w-24 truncate @max-[72rem]:sr-only" : undefined}>
              {user.username}
            </span>
          </Button>
        </Tooltip>
      ) : null}
    </div>
  );
};
