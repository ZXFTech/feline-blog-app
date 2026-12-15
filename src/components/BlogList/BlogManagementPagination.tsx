"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { DataTablePagination } from "@/components/ui/forai/data-table-pagination";
import { LoadingStatus } from "@/components/ui/skeleton";
import { blogManagementPagePath } from "@/lib/blog/management-paths";

export function BlogManagementPagination({
  page,
  pageCount,
  search,
  onNavigate,
}: {
  page: number;
  pageCount: number;
  search: string;
  onNavigate?: (href: string) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function changePage(pageIndex: number) {
    const nextPage = pageIndex + 1;
    if (pending || nextPage < 1 || nextPage > pageCount || nextPage === page) return;

    const href = blogManagementPagePath(nextPage, search);
    if (onNavigate) {
      onNavigate(href);
      return;
    }

    startTransition(() => router.push(href, { scroll: false }));
  }

  return (
    <div data-forai-list-controls="" className="p-0">
      <DataTablePagination
        label="文章分页"
        pageIndex={page - 1}
        pageCount={pageCount}
        onPageChange={changePage}
        disabled={pending}
      />
      <LoadingStatus>{pending ? "正在读取文章列表的目标页" : ""}</LoadingStatus>
    </div>
  );
}
