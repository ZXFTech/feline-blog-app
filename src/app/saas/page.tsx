import { redirect } from "next/navigation";
import { BusinessMaintenanceState } from "@/components/AppStatus";
import { requireSaasSession } from "@/app/saas/_lib/session";
import { canManageBlog } from "@/lib/auth/userAuth";
import { BLOG_MANAGEMENT_PATH } from "@/lib/blog/management-paths";
import { SAAS_CHECKLISTS_PATH } from "@/lib/saas/paths";

export default async function SaasPage() {
  const auth = await requireSaasSession();
  if (auth.status !== "success") return <BusinessMaintenanceState />;
  redirect(canManageBlog(auth.data.role) ? BLOG_MANAGEMENT_PATH : SAAS_CHECKLISTS_PATH);
}
