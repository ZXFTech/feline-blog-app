import { randomUUID } from "node:crypto";
import Content from "@/components/Content";
import { ChecklistFormScreen } from "@/components/Checklist/ChecklistFormScreen";
import { NeuPanel } from "@/components/ui/neu-panel";
import { buttonVariants } from "@/components/ui/button";
import { requireAuth } from "@/lib/auth/userAuth";

export default async function NewChecklistPage() {
  const auth = await requireAuth();
  return (
    <Content className="checklist-content checklist-form-content">
      <main className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden p-[var(--spacing-panel-inset-default)]">
        <header className="shrink-0">
          <h1 className="text-2xl font-bold">新建确认清单</h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            设置一个明确截止时间，并写下所有需要确认的事项。
          </p>
        </header>
        {auth.status === "success" ? (
          <NeuPanel density="default" className="min-h-0 flex-1">
            <ChecklistFormScreen createRequestId={randomUUID()} />
          </NeuPanel>
        ) : (
          <section className="flex flex-col gap-[var(--spacing-panel-gap-comfortable)] p-[var(--spacing-panel-inset-comfortable)]">
            <h2 className="text-lg font-semibold">{auth.status === "temporary_failure" ? "认证服务暂时不可用" : "请先登录"}</h2>
            <p className="text-sm text-muted-foreground">{auth.status === "temporary_failure" ? auth.message : "登录后才能把清单保存到你的账号。"}</p>
            <a
              href={auth.status === "temporary_failure" ? "/checklists/new" : "/login?returnTo=%2Fchecklists%2Fnew"}
              className={buttonVariants({
                variant: "primary",
                className: auth.status === "temporary_failure" ? undefined : "self-start",
              })}
            >
              {auth.status === "temporary_failure" ? "重试" : "前往登录"}
            </a>
          </section>
        )}
      </main>
    </Content>
  );
}
