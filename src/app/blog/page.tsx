import BlogList from "@/components/BlogList/blogList";
import Content from "@/components/Content";
import {
  BlogListOperationBar,
  BlogPaginationLink,
} from "@/components/BlogList/BlogListOperationBar";
import { BlogRecovery } from "@/components/Blog/BlogRecovery";
import { NeuPanel } from "@/components/ui/neu-panel";
import { StyledLink } from "@/components/ui/styled-link";
import { getBlogList } from "@/db/blogAction";
import { hasBlogRoles } from "@/lib/auth/userAuth";
import { parsePositiveInt } from "@/lib/server/validation";
import { redirect } from "next/navigation";

const pageSize = 20;

interface BlogPageProps {
  searchParams: Promise<{
    orderBy?: string | string[];
    content?: string | string[];
    page?: string | string[];
  }>;
}

export default async function Blog({ searchParams }: BlogPageProps) {
  const { orderBy, content, page } = await searchParams;
  const order = (Array.isArray(orderBy) ? orderBy[0] : orderBy) === "asc" ? "asc" : "desc";
  const search = (Array.isArray(content) ? content[0] : content)?.trim() ?? "";
  const requestedPage = parsePositiveInt(Array.isArray(page) ? page[0] : page) ?? 1;
  const [result, author] = await Promise.all([
    getBlogList(requestedPage, pageSize, { orderBy: order, content: search }),
    hasBlogRoles(),
  ]);
  const pageHref = (target: number) => {
    const query = new URLSearchParams();
    if (order === "asc") query.set("orderBy", order);
    if (search) query.set("content", search);
    if (target > 1) query.set("page", String(target));
    return query.size ? `/blog?${query}` : "/blog";
  };
  const currentPage = result.status === "success" ? result.data.pageBean.pageNum : requestedPage;
  if (currentPage !== requestedPage) redirect(pageHref(currentPage));
  const total = result.status === "success" ? result.data.total : 0;
  const pages = Math.ceil(total / pageSize);

  return (
    <Content className="mx-auto max-w-[700px]">
      <main>
        <h1 className="sr-only">文章列表</h1>
        <BlogListOperationBar
          canWrite={author.status === "success"}
          showsResults={result.status === "success" && result.data.blogs.length > 0}
        />
        {result.status !== "success" ? (
          <NeuPanel elevation="flat">
            <p role="alert">暂时无法读取文章列表。</p>
            <BlogRecovery showBackLink={false} />
          </NeuPanel>
        ) : result.data.blogs.length ? (
          <BlogList dataSource={result.data.blogs} />
        ) : (
          <NeuPanel elevation="flat">
            <p role="status">{search ? "没有匹配的文章" : "暂无已发布文章"}</p>
            {search ? (
              <div className="p-0">
                <StyledLink href={order === "asc" ? "/blog?orderBy=asc" : "/blog"}>
                  清除搜索
                </StyledLink>
              </div>
            ) : null}
          </NeuPanel>
        )}
        {pages > 1 ? (
          <nav
            aria-label="文章分页"
            className="flex flex-wrap items-center gap-[var(--spacing-panel-gap-default)] px-3"
          >
            {currentPage > 1 ? (
              <BlogPaginationLink href={pageHref(currentPage - 1)}>上一页</BlogPaginationLink>
            ) : null}
            <span>
              第 {currentPage} 页，共 {pages} 页
            </span>
            {currentPage < pages ? (
              <BlogPaginationLink href={pageHref(currentPage + 1)}>下一页</BlogPaginationLink>
            ) : null}
          </nav>
        ) : null}
      </main>
    </Content>
  );
}
