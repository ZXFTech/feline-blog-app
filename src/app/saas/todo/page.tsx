import type { Metadata } from "next";
import { SaasSectionNavigation } from "@/app/saas/_components/SaasSectionNavigation";
import { requireSaasSession } from "@/app/saas/_lib/session";
import { renderTodoPage, type TodoPageProps } from "@/app/todo/render-todo-page";
import { BusinessMaintenanceState } from "@/components/AppStatus";
import { SAAS_TODO_PATH } from "@/lib/saas/paths";

export const metadata: Metadata = { title: "待办" };

export default async function SaasTodoPage(props: TodoPageProps) {
  const auth = await requireSaasSession();
  if (auth.status !== "success") return <BusinessMaintenanceState />;
  return renderTodoPage(
    props,
    SAAS_TODO_PATH,
    <SaasSectionNavigation section="todo" role={auth.data.role} />
  );
}
