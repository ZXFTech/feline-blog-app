import Content from "@/components/Content";
import { BlogRecovery } from "@/components/Blog/BlogRecovery";
import { StyledLink } from "@/components/ui/styled-link";
import TagOperator from "@/components/Tag/TagOperator";
import TagShowCase from "@/components/Tag/TagShowCase";
import { getSortedTags } from "@/db/tagAction";
import type { Tag as ITag } from "../../../generated/prisma-postgres/client";

export type CountedTag = ITag & {
  _count: { blogs?: number; todos?: number };
  count: number;
};

interface Props {
  searchParams: Promise<{
    show?: string | string[];
    orderBy?: string | string[];
    content?: string | string[];
  }>;
}

async function TagPage({ searchParams }: Props) {
  const { show, orderBy, content } = await searchParams;
  const search = Array.isArray(content) ? content[0] : content;
  const showMode = (Array.isArray(show) ? show[0] : show) === "blogs" ? "blogs" : "todos";
  const order = (Array.isArray(orderBy) ? orderBy[0] : orderBy) === "asc" ? "asc" : "desc";
  const result = await getSortedTags(showMode, order, search);
  const accessDenied = result.status === "unauthenticated" || result.status === "forbidden";
  return (
    <Content className="mx-auto max-w-[700px]">
      <main>
        <h1 className="sr-only">标签统计</h1>
        {accessDenied ? null : <TagOperator showsResults={result.status === "success"} />}
        {result.status === "success" ? (
          <TagShowCase
            tags={result.data.tags}
            max={result.data.max}
            filtered={Boolean(search?.trim())}
          />
        ) : (
          <div className="space-y-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
            <p role="alert">
              {result.status === "unauthenticated"
                ? "登录后可以查看标签统计。"
                : result.status === "forbidden"
                  ? "当前账号没有查看标签统计的权限。"
                  : "暂时无法读取标签。"}
            </p>
            {result.status === "unauthenticated" ? (
              <StyledLink href="/login">登录</StyledLink>
            ) : null}
            {accessDenied ? null : <BlogRecovery showBackLink={false} />}
          </div>
        )}
      </main>
    </Content>
  );
}

export default TagPage;
