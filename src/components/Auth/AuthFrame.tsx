import type { ReactNode } from "react";
import { AccountEntry } from "@/components/Auth/AccountEntry";
import Content from "@/components/Content";
import { StyledLink } from "@/components/ui/styled-link";

const loginLink = { href: "/login", label: "前往登录" } as const;
const accountLink = { href: "/profile", label: "账号与安全" } as const;

type AuthDestination = typeof loginLink.href | typeof accountLink.href;

interface AuthFrameProps {
  title: string;
  children: ReactNode;
  currentPage?: AuthDestination;
  variant?: "default" | "settings";
  showNavigation?: boolean;
  action?: ReactNode;
  renderActions?: (navigation: ReactNode) => ReactNode;
  primaryLink?: AuthDestination;
}

export function AuthFrame({
  title,
  children,
  currentPage,
  variant = "default",
  showNavigation = variant === "default",
  action,
  renderActions,
  primaryLink,
}: AuthFrameProps) {
  const links =
    primaryLink === accountLink.href ? [accountLink, loginLink] : [loginLink, accountLink];
  const navigation = showNavigation
    ? links
        .filter(({ href }) => href !== currentPage)
        .map(({ href, label }) => {
          const variant = href === primaryLink ? "primary" : "default";
          return href === accountLink.href ? (
            <AccountEntry key={href} variant={variant}>
              {label}
            </AccountEntry>
          ) : (
            <StyledLink key={href} href={href} variant={variant}>
              {label}
            </StyledLink>
          );
        })
    : null;
  return (
    <Content>
      <main className="mx-auto flex max-w-xl flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
        {variant === "default" ? <p>neon cat · 账号与安全</p> : null}
        <h1 className="text-2xl font-semibold">{title}</h1>
        {children}
        {renderActions?.(navigation)}
        {!renderActions && (action || navigation) ? (
          <div className="flex flex-wrap items-start gap-[var(--spacing-panel-gap-default)]">
            {action}
            {navigation}
          </div>
        ) : null}
      </main>
    </Content>
  );
}
