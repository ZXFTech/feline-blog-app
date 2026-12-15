import { BlogStatusPanel } from "@/components/Blog/BlogStatus";
import { BlogRecovery } from "@/components/Blog/BlogRecovery";
import { StyledLink } from "@/components/ui/styled-link";
import { BLOG_MANAGEMENT_PATH } from "@/lib/blog/management-paths";
import type { ActionFailureStatus } from "@/lib/server/actionResult";

export function BlogEditorRecovery({
  status,
  title,
  subject = "文章",
  backHref = BLOG_MANAGEMENT_PATH,
  backLabel = "返回博客管理",
}: {
  status: ActionFailureStatus;
  title: string;
  subject?: string;
  backHref?: string;
  backLabel?: string;
}) {
  const forbidden = status === "forbidden";
  const unavailable = status === "not_found" || status === "invalid_input";

  return (
    <BlogStatusPanel
      title={title}
      description={
        forbidden
          ? "当前账号没有博客作者权限。"
          : unavailable
            ? `找不到可访问的${subject}。`
            : `暂时无法读取${subject}。`
      }
      failure
      plain
    >
      <div className="flex flex-wrap items-center gap-panel-gap-default p-0">
        {forbidden ? (
          <>
            <StyledLink href="/profile">查看账号</StyledLink>
            <StyledLink href="/blog">返回公开文章列表</StyledLink>
          </>
        ) : (
          <>
            {!unavailable ? <BlogRecovery showBackLink={false} /> : null}
            <StyledLink href={backHref}>{backLabel}</StyledLink>
          </>
        )}
      </div>
    </BlogStatusPanel>
  );
}
