import { AccountLoading } from "@/app/_components/AccountLoading";

export default function LoadingMaintenance() {
  return <AccountLoading pathname="/maintenance" message="正在检查业务状态…" />;
}
