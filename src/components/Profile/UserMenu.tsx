"use client";
import { useState } from "react";

import { StyledLink } from "@/components/ui/styled-link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export const UserMenu = ({
  prefetch,
  compact = false,
}: {
  prefetch?: boolean;
  compact?: boolean;
}) => {
  const { authEnabled, logout, retry, user, authUnavailable, authLoading, canSignOut } = useAuth();
  const [error, setError] = useState("");
  const [logoutPending, setLogoutPending] = useState(false);
  const linkClassName = compact ? "@max-[72rem]:px-1.5" : undefined;

  function retryIdentity() {
    setError("");
    retry();
  }

  async function signOut() {
    setLogoutPending(true);
    setError("");
    try {
      await logout();
    } catch {
      setError("退出尚未确认，请重新核验会话状态");
    } finally {
      setLogoutPending(false);
    }
  }
  if (authEnabled === false)
    return (
      <StyledLink href="/profile" prefetch={prefetch} className={linkClassName}>
        账号与安全
      </StyledLink>
    );

  if (authUnavailable || error) {
    const message =
      error || (canSignOut ? "身份暂时不可用，请稍后重试" : "认证配置暂时不可用，请联系维护者");

    if (compact) {
      return (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              className={linkClassName}
              variant="warning"
              aria-label="账号与安全，身份状态异常"
            >
              账号与安全
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[1000] w-56">
            <DropdownMenuLabel role="alert">{message}</DropdownMenuLabel>
            <DropdownMenuItem
              disabled={authLoading}
              onSelect={(event) => {
                event.preventDefault();
                retryIdentity();
              }}
            >
              重新核验
            </DropdownMenuItem>
            {canSignOut ? (
              <DropdownMenuItem
                disabled={logoutPending}
                onSelect={(event) => {
                  event.preventDefault();
                  void signOut();
                }}
              >
                退出当前平台
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }

    return (
      <div className="flex flex-col gap-2">
        <span role="alert">{message}</span>
        <div className="flex items-center gap-3">
          <Button loading={authLoading} onClick={retryIdentity}>
            重新核验
          </Button>
          {canSignOut ? (
            <Button loading={logoutPending} onClick={signOut}>
              退出当前平台
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <StyledLink href="/login" prefetch={prefetch} className={linkClassName}>
        登录
      </StyledLink>
    );
  }
  return (
    <div className={cn("flex items-center gap-3", compact && "@max-[72rem]:gap-1")}>
      <StyledLink href="/profile" className={linkClassName}>
        账号与安全
      </StyledLink>
      <Button
        materialIcon="person"
        className={cn(
          "profile-container m-0! flex items-center gap-1 text-center",
          compact && "@max-[72rem]:size-[1.8125rem] @max-[72rem]:p-0"
        )}
        aria-label={`退出当前平台：${user.username}`}
        title="退出当前平台"
        loading={logoutPending}
        onClick={signOut}
      >
        <span className={compact ? "max-w-24 truncate @max-[72rem]:sr-only" : undefined}>
          {user.username}
        </span>
      </Button>
    </div>
  );
};
