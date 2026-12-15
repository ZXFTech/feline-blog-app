import type { ReactNode } from "react";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function BlogDraftsTable({
  children,
  state,
  busy,
}: {
  children?: ReactNode;
  state?: ReactNode;
  busy?: boolean;
}) {
  return (
    <Table
      framed
      bodyState={state}
      viewportLabel="待发布草稿表格滚动区域"
      viewportClassName="max-h-[max(20rem,calc(100dvh-18rem))] overflow-y-auto"
      aria-label="待发布草稿"
      aria-busy={busy || undefined}
      className="w-full min-w-[15rem] table-fixed border-separate border-spacing-0 [&>thead>tr>*]:border-b [&>tbody>tr:not(:last-child)>*]:border-b"
    >
      <colgroup>
        <col />
        <col className="w-24 sm:w-36" />
        <col className="w-24 sm:w-40" />
      </colgroup>
      <TableHeader className="sticky top-0 z-10 bg-background">
        <TableRow>
          <TableHead scope="col">草稿标题</TableHead>
          <TableHead scope="col">最后保存</TableHead>
          <TableHead scope="col" className="text-end">
            操作
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}
