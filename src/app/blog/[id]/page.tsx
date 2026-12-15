import { StyledLink } from "@/components/ui/styled-link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import Tag from "@/components/Tag";
import { BlogMarkdown } from "@/components/Blog/BlogMarkdown";
import { getBlogById } from "@/db/blogAction";
import { BlogRecovery } from "@/components/Blog/BlogRecovery";
import { BlogStatusPanel } from "@/components/Blog/BlogStatus";
import BlogOperationBar from "@/components/Blog/BlogOperationBar";
import TOC from "@/components/Blog/TOC";
import { BlogReading } from "@/components/Blog/BlogReading";
import Content from "@/components/Content";
import AdjacentBlogs from "@/components/Blog/AdjacentBlogs";
import { blogEditPath } from "@/lib/blog/management-paths";

interface Props {
  params: Promise<{ id: string }>;
}

const loadArticle = cache(getBlogById);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const result = await loadArticle(id);
  if (result.status !== "success" || !result.data.blog) return {};
  return { title: result.data.blog.title };
}

const Blog = async ({ params }: Props) => {
  const { id } = await params;
  const result = await loadArticle(id);
  if (result.status === "invalid_input" || result.status === "not_found") notFound();
  if (result.status !== "success") {
    return (
      <Content className="mx-auto max-w-[700px]">
        <BlogStatusPanel
          title="暂时无法读取文章"
          description="可以重试或返回文章列表。"
          failure
          plain
        >
          <BlogRecovery />
        </BlogStatusPanel>
      </Content>
    );
  }
  const { blog, isLiked, isFavorite, canEdit, interactionUnavailable } = result.data;
  if (!blog) notFound();

  return (
    <BlogReading articleKey={String(blog.id)} articleTitle={blog.title}>
      <Content
        className="mx-auto max-w-[700px]"
        rightSideBar={
          <div className="flex flex-col gap-[var(--spacing-panel-gap-default)] p-0">
            {canEdit ? (
              <StyledLink className="self-start" href={blogEditPath(blog.id)}>
                编辑
              </StyledLink>
            ) : null}
            <TOC />
          </div>
        }
      >
        <main className="flex min-w-0 flex-col" id="blog-container">
          <article className="blog-content-container flex min-w-0 flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
            <div className="flex min-w-0 flex-col gap-[var(--spacing-panel-gap-default)]">
              <h1 className="blog-article-title" data-blog-title="">
                {blog.title}
              </h1>
              <div className="flex min-w-0 flex-wrap items-center justify-between p-0">
                <Tag className="ml-0 min-w-0 [overflow-wrap:anywhere] [&_span]:whitespace-normal">
                  {blog.author.username}
                </Tag>
                {blog.tags.length ? (
                  <ul className="mx-0 flex min-w-0 list-none flex-wrap gap-1 p-0">
                    {blog.tags.map((item) => (
                      <li key={item.tagId} className="min-w-0 p-0">
                        <Tag
                          color={item.tag.color}
                          className="min-w-0 [overflow-wrap:anywhere] [&_span]:whitespace-normal"
                        >
                          {item.tag.content}
                        </Tag>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
            <TOC compact />
            <BlogMarkdown
              id="blog-content"
              className="blog-content flex-1"
              content={blog.content}
            />
          </article>
          {interactionUnavailable ? (
            <div className="mt-2 flex flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
              <p role="alert">暂时无法读取点赞和收藏状态。</p>
              <BlogRecovery showBackLink={false} />
            </div>
          ) : (
            <BlogOperationBar
              key={blog.id}
              likes={blog.likeCount ?? 0}
              favorite={blog.favoriteCount ?? 0}
              id={blog.id}
              isLiked={isLiked}
              isFavorite={isFavorite}
            />
          )}
          <AdjacentBlogs id={blog.id} />
        </main>
      </Content>
    </BlogReading>
  );
};

export default Blog;
