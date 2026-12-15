import { AppStatus, BusinessMaintenanceState } from "@/components/AppStatus";
import { StyledLink } from "@/components/ui/styled-link";
import { assertBusinessReady } from "@/lib/auth/sdk/business";

export const dynamic = "force-dynamic";

export default async function Maintenance() {
  try {
    await assertBusinessReady();
  } catch {
    return <BusinessMaintenanceState />;
  }

  return (
    <AppStatus title="业务可用">
      <StyledLink href="/" className="self-start" variant="primary">
        返回首页
      </StyledLink>
    </AppStatus>
  );
}
