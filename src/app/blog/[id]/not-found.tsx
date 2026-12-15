import { BlogStatusPanel } from "@/components/Blog/BlogStatus";
import Content from "@/components/Content";
import { StyledLink } from "@/components/ui/styled-link";

export default function ArticleNotFound() {
  return (
    <Content className="mx-auto max-w-[700px]">
      <BlogStatusPanel title="文章不存在" description="这篇文章可能已删除。" plain>
        <div className="p-0">
          <StyledLink href="/blog">返回文章列表</StyledLink>
        </div>
      </BlogStatusPanel>
    </Content>
  );
}
