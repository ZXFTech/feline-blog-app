import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { hasBlogRoles } from "@/lib/auth/userAuth";
import BlogEditor from "@/components/BlogList/BlogEditor";
import Content from "@/components/Content";
import { getBlogDraft } from "@/db/blogDraftAction";
import { getAllTags } from "@/db/tagAction";
import { BlogEditorRecovery } from "@/components/BlogList/BlogEditorRecovery";
import {
  BLOG_DRAFTS_PATH,
  BLOG_NEW_PATH,
  blogAdminLoginPath,
  saasReturnTo,
} from "@/lib/blog/management-paths";
import type { BlogEditorSeed } from "@/types/blog-draft";

export const metadata: Metadata = { title: "新建文章", robots: { index: false, follow: false } };
const emptySeed: BlogEditorSeed = {
  draftId: null,
  blogId: null,
  title: "",
  content: "",
  tags: [],
  revision: 0,
  publishedRevision: 0,
  savedAt: null,
};
const New = async ({ searchParams }: { searchParams: Promise<{ draft?: string | string[] }> }) => {
  const auth = await hasBlogRoles();
  const { draft } = await searchParams;
  const query = typeof draft === "string" ? new URLSearchParams({ draft }).toString() : null;
  const loginHref = blogAdminLoginPath(saasReturnTo(BLOG_NEW_PATH, query));
  if (auth.status === "unauthenticated") redirect(loginHref);
  if (auth.status !== "success")
    return (
      <Content>
        <BlogEditorRecovery status={auth.status} title="新建文章" />
      </Content>
    );
  const result =
    draft === undefined
      ? { status: "success" as const, data: emptySeed }
      : await getBlogDraft(draft);
  if (result.status === "unauthenticated") redirect(loginHref);
  if (result.status !== "success")
    return (
      <Content>
        <BlogEditorRecovery
          status={result.status}
          title="新建文章"
          subject="草稿"
          backHref={BLOG_DRAFTS_PATH}
          backLabel="返回我的草稿"
        />
      </Content>
    );
  const options = await getAllTags();

  return (
    <Content>
      <BlogEditor seed={result.data} initialTagOptions={options} />
    </Content>
  );
};

export default New;
