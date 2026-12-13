"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { LoadingStatus } from "@/components/ui/skeleton";

export function BlogRecovery({ showBackLink = true }: { showBackLink?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-[var(--spacing-panel-gap-default)] p-0">
      <Button
        loading={pending}
        focusableWhenDisabled
        className="aria-disabled:opacity-65"
        onClick={() => startTransition(() => router.refresh())}
      >
        重试
      </Button>
      {showBackLink ? (
        <Link href="/blog" className={buttonVariants()}>
          返回文章列表
        </Link>
      ) : null}
      <LoadingStatus>{pending ? "正在重新读取当前页面" : ""}</LoadingStatus>
    </div>
  );
}
