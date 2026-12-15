import type { ReactNode } from "react";
import Content from "@/components/Content";
import {
  ChecklistListFilters,
  ChecklistResetFilters,
} from "@/components/Checklist/ChecklistListFilters";
import {
  ChecklistListResults,
  ChecklistListSearchProvider,
} from "@/components/Checklist/ChecklistListSearch";
import { ChecklistVirtualGrid } from "@/components/Checklist/ChecklistVirtualGrid";
import { StyledLink } from "@/components/ui/styled-link";
import { buttonVariants } from "@/components/ui/button";
import { getChecklists } from "@/db/checklistAction";
import { authRetryHref } from "@/lib/auth/sdk/retry-href";

export interface ChecklistPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function renderChecklistListPage({
  searchParams,
  listPath,
  navigation,
}: ChecklistPageProps & {
  listPath: "/checklists" | "/saas/checklists";
  navigation?: ReactNode;
}) {
  const params = await searchParams;
  const value = (key: string) => (typeof params[key] === "string" ? params[key] : undefined);
  const expiry = value("expiry") as "active" | "expired" | undefined;
  const confirmation = value("confirmation") as
    | "all"
    | "confirmed"
    | "partial"
    | "unconfirmed"
    | undefined;
  const q = value("q") ?? "";
  const result = await getChecklists({ expiry, confirmation, q });
  const authorized = result.status !== "unauthenticated" && result.status !== "forbidden";
  const hasResults = result.status === "success" && result.data.items.length > 0;
  const hasRefinedFilters = Boolean(confirmation && confirmation !== "all") || Boolean(q.trim());
  const hasFilters = expiry === "expired" || hasRefinedFilters;
  const emptyTitle = hasRefinedFilters
    ? "没有符合条件的清单"
    : expiry === "expired"
      ? "没有已过期的清单"
      : "还没有未过期的清单";
  const retryQuery = new URLSearchParams();
  if (expiry) retryQuery.set("expiry", expiry);
  if (confirmation) retryQuery.set("confirmation", confirmation);
  if (q) retryQuery.set("q", q);
  const retryHref = retryQuery.size ? `${listPath}?${retryQuery}` : listPath;

  return (
    <ChecklistListSearchProvider>
      <Content
        rightSideBarFirstOnCompact
        rightSideBar={
          !authorized ? undefined : (
            <div className="flex flex-col gap-[var(--spacing-panel-gap-compact)] p-[var(--spacing-panel-inset-compact)]">
              <ChecklistListFilters />
            </div>
          )
        }
      >
        <main className="flex h-full min-h-[36rem] flex-col gap-4 p-[var(--spacing-panel-inset-default)]">
          {navigation}
          <header className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-2xl font-bold">确认清单</h1>
            {result.status === "success" ? (
              <div className="flex flex-wrap justify-end gap-2">
                <StyledLink href="/checklists/trash">回收站</StyledLink>
                <StyledLink href="/checklists/new" variant="primary">
                  新建清单
                </StyledLink>
              </div>
            ) : null}
          </header>
          <ChecklistListResults hasResults={hasResults}>
            {result.status === "unauthenticated" ? (
              <section className="flex flex-col gap-[var(--spacing-panel-gap-comfortable)] p-[var(--spacing-panel-inset-comfortable)]">
                <h2 className="text-lg font-semibold">登录后使用清单</h2>
                <a
                  href={authRetryHref("/login", listPath)}
                  className={buttonVariants({ variant: "primary", className: "self-start" })}
                >
                  前往登录
                </a>
              </section>
            ) : result.status !== "success" ? (
              <section className="flex flex-col gap-[var(--spacing-panel-gap-comfortable)] p-[var(--spacing-panel-inset-comfortable)]">
                <h2 className="text-lg font-semibold">暂时无法读取清单</h2>
                <p role="alert" className="text-sm text-destructive">
                  {result.message}
                </p>
                {result.status === "temporary_failure" ? (
                  <a href={retryHref} className={buttonVariants({ className: "self-start" })}>
                    重试
                  </a>
                ) : result.status === "forbidden" ? (
                  <StyledLink href="/profile" className="self-start">
                    查看账号
                  </StyledLink>
                ) : (
                  <ChecklistResetFilters />
                )}
              </section>
            ) : result.data.items.length === 0 ? (
              <section className="flex flex-col gap-[var(--spacing-panel-gap-comfortable)] p-[var(--spacing-panel-inset-comfortable)]">
                <h2 className="text-lg font-semibold">{emptyTitle}</h2>
                {hasFilters ? <ChecklistResetFilters /> : null}
              </section>
            ) : (
              <ChecklistVirtualGrid
                initial={result.data}
                query={{ expiry: expiry ?? "active", confirmation: confirmation ?? "all", q }}
              />
            )}
          </ChecklistListResults>
        </main>
      </Content>
    </ChecklistListSearchProvider>
  );
}
