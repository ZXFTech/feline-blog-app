import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SaasSectionNavigation } from "@/app/saas/_components/SaasSectionNavigation";
import { requireSaasSession } from "@/app/saas/_lib/session";
import { BusinessMaintenanceState } from "@/components/AppStatus";
import { BlogRecovery } from "@/components/Blog/BlogRecovery";
import { BlogEditorRecovery } from "@/components/BlogList/BlogEditorRecovery";
import {
  BlogManagementFrame,
  BlogManagementList,
  BlogManagementTable,
} from "@/components/BlogList/BlogManagementList";
import { BlogManagementSearch } from "@/components/BlogList/BlogManagementSearch";
import Content from "@/components/Content";
import { getMyBlogList } from "@/db/blogAction";
import {
  blogAdminLoginPath,
  blogManagementPagePath,
  normalizeBlogManagementSearch,
} from "@/lib/blog/management-paths";
import { parsePositiveInt } from "@/lib/server/validation";

export const metadata: Metadata = { title: "博客管理" };

export default async function BlogManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; q?: string | string[] }>;
}) {
  const auth = await requireSaasSession();
  if (auth.status !== "success") return <BusinessMaintenanceState />;
  const navigation = (
    <SaasSectionNavigation
      section="blog"
      role={auth.data.role}
      className="mx-auto w-full max-w-4xl px-panel-inset-default pt-panel-inset-default"
    />
  );
  const { page, q } = await searchParams;
  const requestedPage = parsePositiveInt(Array.isArray(page) ? page[0] : page) ?? 1;
  const query = normalizeBlogManagementSearch((Array.isArray(q) ? q[0] : q) ?? "");
  const result = await getMyBlogList(requestedPage, query);
  if (result.status === "unauthenticated") {
    redirect(blogAdminLoginPath(blogManagementPagePath(requestedPage, query)));
  }
  if (result.status === "forbidden") {
    return (
      <Content>
        {navigation}
        <BlogEditorRecovery status={result.status} title="博客管理" />
      </Content>
    );
  }
  if (result.status !== "success") {
    return (
      <Content>
        {navigation}
        <BlogManagementFrame>
          <BlogManagementSearch />
          <BlogManagementTable
            state={
              <div className="flex flex-col gap-panel-gap-default p-panel-inset-default">
                <p role="alert">暂时无法读取文章列表。</p>
                <BlogRecovery showBackLink={false} />
              </div>
            }
          />
        </BlogManagementFrame>
      </Content>
    );
  }
  if (result.data.page !== requestedPage) redirect(blogManagementPagePath(result.data.page, query));
  return (
    <Content>
      {navigation}
      <BlogManagementList data={result.data} search={query} />
    </Content>
  );
}
