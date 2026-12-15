import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Content from "@/components/Content";
import { BlogDrafts } from "@/components/BlogList/BlogDrafts";
import { BlogEditorRecovery } from "@/components/BlogList/BlogEditorRecovery";
import { getMyBlogDrafts } from "@/db/blogDraftAction";
import { BLOG_DRAFTS_PATH, blogAdminLoginPath, saasReturnTo } from "@/lib/blog/management-paths";
import { parsePositiveInt } from "@/lib/server/validation";

export const metadata: Metadata = { title: "我的草稿", robots: { index: false, follow: false } };
export default async function DraftsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { page } = await searchParams;
  const rawPage = Array.isArray(page) ? page[0] : page;
  const requestedPage = parsePositiveInt(rawPage) ?? 1;
  const result = await getMyBlogDrafts(requestedPage);
  if (result.status === "unauthenticated") {
    const query = rawPage ? new URLSearchParams({ page: rawPage }).toString() : null;
    redirect(blogAdminLoginPath(saasReturnTo(BLOG_DRAFTS_PATH, query)));
  }
  if (result.status === "forbidden")
    return (
      <Content>
        <BlogEditorRecovery title="我的草稿" subject="草稿" status={result.status} />
      </Content>
    );
  return (
    <Content>
      <main>
        <BlogDrafts key={requestedPage} initial={result} initialPage={requestedPage} />
      </main>
    </Content>
  );
}
