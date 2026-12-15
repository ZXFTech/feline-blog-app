// Adapted from shadcn/ui's Table and Nova recipe (MIT).
import type { ComponentProps, ReactNode } from "react";
import { TableViewport } from "@/components/ui/table-viewport";
import { cn } from "@/lib/utils";

export const NUMERIC_CELL_CLASS = "text-right tabular-nums";

type TableProps = ComponentProps<"table"> & {
  viewport?: "auto" | "none";
  viewportLabel?: string;
  viewportClassName?: string;
  framed?: boolean;
  bodyState?: ReactNode;
};

function Table({ className, viewport = "auto", viewportLabel, viewportClassName, framed, bodyState, ...props }: TableProps) {
  const table = <table data-slot="table" className={cn("mx-auto w-auto table-auto caption-bottom text-sm", className)} {...props} />;
  if (viewport === "none") return table;
  const label = viewportLabel ?? (props["aria-label"] ? `${props["aria-label"]}横向滚动区域` : "表格滚动区域");
  const hasFrame = framed || bodyState != null;
  const tableViewport = (
    <TableViewport
      aria-label={label}
      className={cn(hasFrame && (bodyState != null ? "rounded-t-md" : "rounded-md"), viewportClassName)}
    >
      {table}
    </TableViewport>
  );
  return hasFrame ? <div data-slot="table-frame" className="min-w-0 rounded-md border">{tableViewport}{bodyState}</div> : tableViewport;
}

function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("bg-muted/40 [&_tr]:border-b", className)} {...props} />;
}

function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

function TableFooter({ className, ...props }: ComponentProps<"tfoot">) {
  return <tfoot data-slot="table-footer" className={cn("border-t bg-muted/50 font-medium [&>tr]:last:border-b-0", className)} {...props} />;
}

function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr data-slot="table-row" className={cn("border-b transition-colors [&:where(tbody_tr)]:hover:bg-muted/50 [&:where(tbody_tr)]:has-aria-expanded:bg-muted/50 aria-hidden:hover:bg-transparent data-[state=selected]:bg-muted data-[state=selected]:hover:bg-muted motion-reduce:transition-none", className)} {...props} />;
}

function TableHead({ className, ...props }: ComponentProps<"th">) {
  return <th data-slot="table-head" className={cn("h-10 px-2 text-start align-middle font-medium whitespace-normal wrap-break-word text-foreground [&:has([role=checkbox])]:pe-0", className)} {...props} />;
}

function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("p-2 align-middle whitespace-normal wrap-anywhere [&:has([role=checkbox])]:pe-0", className)} {...props} />;
}

function TableCaption({ className, visible = false, ...props }: ComponentProps<"caption"> & { visible?: boolean }) {
  return <caption data-slot="table-caption" className={cn(visible ? "mt-4 text-sm text-muted-foreground" : "sr-only", className)} {...props} />;
}

export { Table, TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell, TableCaption, TableViewport };
