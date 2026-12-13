import { AccountLoading } from "@/app/_components/AccountLoading";

export default function LoadingProfileSetup() {
  return <AccountLoading pathname="/auth/setup" message="正在核验资料状态…" />;
}
