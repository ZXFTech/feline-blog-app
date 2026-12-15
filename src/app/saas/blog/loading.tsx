import Content from "@/components/Content";
import { BlogManagementFrame, BlogManagementTable } from "@/components/BlogList/BlogManagementList";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

export default function LoadingBlogManagement() {
  return (
    <Content>
      <BlogManagementFrame
        actions={
          <>
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-20" />
          </>
        }
      >
        <LoadingStatus>正在读取文章列表…</LoadingStatus>
        <Skeleton className="h-8 w-full max-w-xs" />
        <Skeleton className="h-4 w-28" />
        <BlogManagementTable loading>
          {[1, 2, 3].map((row) => (
            <TableRow key={row} aria-hidden="true">
              <TableCell>
                <Skeleton className="h-5 w-40 max-w-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-24 max-w-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="ms-auto h-7 w-10 max-w-full" />
              </TableCell>
            </TableRow>
          ))}
        </BlogManagementTable>
      </BlogManagementFrame>
    </Content>
  );
}
