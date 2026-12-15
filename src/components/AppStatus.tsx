import type { ReactNode } from "react";
import { AccountEntry } from "@/components/Auth/AccountEntry";
import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { StyledLink } from "@/components/ui/styled-link";
import {
  maintenanceAccountAction,
  maintenanceLoginAction,
  maintenanceTitle,
} from "@/lib/auth/sdk/maintenance-content";

export function AppStatus({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <Content>
      <main className="mx-auto flex max-w-xl flex-col gap-panel-gap-default p-panel-inset-default">
        {title ? <h1 className="text-2xl font-semibold">{title}</h1> : null}
        {children}
      </main>
    </Content>
  );
}
interface AppLoadingStateProps {
  title?: string;
  message?: string;
  children?: ReactNode;
}

export function AppLoadingState({
  title,
  message = "正在加载页面…",
  children,
}: AppLoadingStateProps) {
  return (
    <AppStatus title={title}>
      <LoadingStatus>{message}</LoadingStatus>
      <div aria-busy="true" className="grid gap-3">
        {children ?? (
          <>
            {!title && <Skeleton className="h-7 w-40 max-w-full" />}
            <Skeleton className="w-full max-w-96" />
            <Skeleton className="w-3/4 max-w-72" />
          </>
        )}
      </div>
    </AppStatus>
  );
}

export function BusinessMaintenanceState() {
  return (
    <AppStatus title={maintenanceTitle}>
      <nav aria-label="账号操作" className="flex flex-wrap items-start gap-panel-gap-default">
        <StyledLink href={maintenanceLoginAction.href} variant="primary">
          {maintenanceLoginAction.label}
        </StyledLink>
        <AccountEntry>{maintenanceAccountAction.label}</AccountEntry>
      </nav>
    </AppStatus>
  );
}
