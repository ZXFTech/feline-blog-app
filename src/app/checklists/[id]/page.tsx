import Content from "@/components/Content";
import { ChecklistDetailView } from "@/components/Checklist/ChecklistDetailView";
import { StyledLink } from "@/components/ui/styled-link";
import { buttonVariants } from "@/components/ui/button";
import { getChecklistDetail } from "@/db/checklistAction";

export default async function ChecklistDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getChecklistDetail(id);
  const detailHref = `/checklists/${encodeURIComponent(id)}`;
  return (
    <Content className="checklist-content">
      <main className="h-full min-h-0 w-full p-[var(--spacing-panel-inset-default)]">
        {result.status === "success" ? (
          <ChecklistDetailView initial={result.data} />
        ) : (
          <section className="flex flex-col gap-[var(--spacing-panel-gap-comfortable)] p-[var(--spacing-panel-inset-comfortable)]">
            <h1 className="text-xl font-semibold">无法打开清单</h1>
            <p role="alert" className="text-sm text-muted-foreground">
              {result.message}
            </p>
            <div className="flex flex-wrap gap-2">
              {result.status === "unauthenticated" ? (
                <a href={`/login?returnTo=${encodeURIComponent(detailHref)}`} className={buttonVariants({ variant: "primary" })}>
                  前往登录
                </a>
              ) : null}
              {result.status === "temporary_failure" ? (
                <a href={detailHref} className={buttonVariants({ variant: "primary" })}>重试</a>
              ) : null}
              <StyledLink href="/checklists">返回清单</StyledLink>
            </div>
          </section>
        )}
      </main>
    </Content>
  );
}
