import BlogList from "@/components/BlogList/blogList";
import Content from "@/components/Content";
import { BlogListOperationBar } from "@/components/BlogList/BlogListOperationBar";
import { BlogRecovery } from "@/components/Blog/BlogRecovery";
import { NeuPanel } from "@/components/ui/neu-panel";
import { StyledLink } from "@/components/ui/styled-link";
import { getBlogList } from "@/db/blogAction";
import { hasBlogRoles } from "@/lib/auth/userAuth";

interface BlogPageProps {
  searchParams: Promise<{
    orderBy?: string | string[];
    content?: string | string[];
  }>;
}

export default async function Blog({ searchParams }: BlogPageProps) {
  const { orderBy, content } = await searchParams;
  const order = (Array.isArray(orderBy) ? orderBy[0] : orderBy) === "asc" ? "asc" : "desc";
  const search = (Array.isArray(content) ? content[0] : content)?.trim() ?? "";
  const [result, author] = await Promise.all([
    getBlogList(1, 20, { orderBy: order, content: search }),
    hasBlogRoles(),
  ]);

  return (
    <Content className="mx-auto max-w-[700px]">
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
    </Content>
  );
}
