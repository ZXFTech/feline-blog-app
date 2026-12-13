import { AccountLoading } from "@/app/_components/AccountLoading";

export default function LoadingLogin() {
  return <AccountLoading pathname="/login" message="正在读取登录配置…" />;
}
