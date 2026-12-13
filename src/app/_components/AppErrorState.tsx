import { useTransition } from "react";
import { AppStatus } from "@/components/AppStatus";
import { Button } from "@/components/ui/button";
import { LoadingStatus } from "@/components/ui/skeleton";

export function AppErrorState({ retry }: { retry: () => void }) {
  const [pending, startTransition] = useTransition();

  return (
    <AppStatus>
      <div role="alert">
        <h1 className="text-2xl font-semibold">页面暂时无法加载</h1>
      </div>
      <Button
        className="self-start aria-disabled:cursor-not-allowed aria-disabled:opacity-65"
        focusableWhenDisabled={pending}
        loading={pending}
        onClick={() => {
          if (!pending) startTransition(retry);
        }}
        variant="primary"
      >
        重试
      </Button>
      <LoadingStatus>{pending ? "正在重试…" : ""}</LoadingStatus>
    </AppStatus>
  );
}
