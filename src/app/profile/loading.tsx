import { AccountLoading } from "@/app/_components/AccountLoading";

export default function LoadingProfile() {
  return <AccountLoading pathname="/profile" message="正在读取账号资料…" />;
}
