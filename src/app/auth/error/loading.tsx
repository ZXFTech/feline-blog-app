import { AccountLoading } from "@/app/_components/AccountLoading";

export default function LoadingAuthError() {
  return <AccountLoading pathname="/auth/error" message="正在读取认证状态…" />;
}
