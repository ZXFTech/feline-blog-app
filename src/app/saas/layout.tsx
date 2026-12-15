import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BusinessMaintenanceState } from "@/components/AppStatus";
import { requireSaasSession } from "@/app/saas/_lib/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SaasLayout({ children }: { children: ReactNode }) {
  const auth = await requireSaasSession();
  return auth.status === "success" ? children : <BusinessMaintenanceState />;
}
