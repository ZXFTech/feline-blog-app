"use client";

import { Pagination, PaginationButton, PaginationContent, PaginationEllipsis, PaginationItem, PaginationNext, PaginationPrevious } from "@/components/ui/forai/pagination";

export function DataTablePagination({
  pageIndex,
  pageCount,
  onPageChange,
  label = "分页",
  previousLabel = "上一页",
  nextLabel = "下一页",
  pageLabel = page => `第 ${page} 页`,
  disabled = false,
}: {
  pageIndex: number;
  pageCount: number;
  onPageChange: (index: number) => void;
  label?: string;
  previousLabel?: string;
  nextLabel?: string;
  pageLabel?: (page: number) => string;
  disabled?: boolean;
}) {
  const currentPage = pageIndex + 1;
  const visiblePages = pageCount <= 5
    ? Array.from({ length: pageCount }, (_, index) => index + 1)
    : [...new Set([1, currentPage - 1, currentPage, currentPage + 1, pageCount])]
      .filter(page => page >= 1 && page <= pageCount);

  return (
    <Pagination aria-label={label} className="ms-auto w-fit max-w-full justify-end">
      <PaginationContent className="justify-end">
        <PaginationItem>
          <PaginationPrevious iconOnly aria-label={previousLabel} disabled={disabled || pageIndex <= 0}
            focusableWhenDisabled className="rtl:[&_svg]:rotate-180" onClick={() => onPageChange(pageIndex - 1)} />
        </PaginationItem>
        {visiblePages.map((page, index) => (
          <PaginationItem key={page} className="flex items-center gap-0.5">
            {index > 0 && page - visiblePages[index - 1] > 1 && <PaginationEllipsis />}
            <PaginationButton isActive={page === currentPage} aria-label={pageLabel(page)} disabled={disabled} onClick={() => onPageChange(page - 1)}>
              {page}
            </PaginationButton>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext iconOnly aria-label={nextLabel} disabled={disabled || currentPage >= pageCount}
            focusableWhenDisabled className="rtl:[&_svg]:rotate-180" onClick={() => onPageChange(pageIndex + 1)} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
