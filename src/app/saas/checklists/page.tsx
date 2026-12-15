import type { Metadata } from "next";
import {
  renderChecklistListPage,
  type ChecklistPageProps,
} from "@/app/checklists/_components/ChecklistListPage";
import { SaasSectionNavigation } from "@/app/saas/_components/SaasSectionNavigation";
import { requireSaasSession } from "@/app/saas/_lib/session";
import { BusinessMaintenanceState } from "@/components/AppStatus";
import { SAAS_CHECKLISTS_PATH } from "@/lib/saas/paths";

export const metadata: Metadata = { title: "清单管理" };

export default async function SaasChecklistsPage(props: ChecklistPageProps) {
  const auth = await requireSaasSession();
  if (auth.status !== "success") return <BusinessMaintenanceState />;
  return renderChecklistListPage({
    ...props,
    listPath: SAAS_CHECKLISTS_PATH,
    navigation: <SaasSectionNavigation section="checklists" role={auth.data.role} />,
  });
}
