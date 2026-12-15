import { authRetryHref } from "@/lib/auth/sdk/retry-href";
import { BLOG_TITLE_MAX_LENGTH } from "@/lib/blog/draft-validation";
import { parseChecklistListInput } from "@/lib/checklists/validation";
import { SAAS_CHECKLISTS_PATH, SAAS_PATH, SAAS_TODO_PATH } from "@/lib/saas/paths";
import { parsePositiveInt, parseString } from "@/lib/server/validation";

export { SAAS_CHECKLISTS_PATH, SAAS_PATH, SAAS_TODO_PATH };
export const BLOG_MANAGEMENT_PATH = `${SAAS_PATH}/blog`;
export const BLOG_NEW_PATH = `${BLOG_MANAGEMENT_PATH}/new`;
export const BLOG_DRAFTS_PATH = `${BLOG_MANAGEMENT_PATH}/drafts`;
export const BLOG_EDIT_PATH_PREFIX = `${BLOG_MANAGEMENT_PATH}/edit`;

export function normalizeBlogManagementSearch(value: string): string {
  const clean = Array.from(value).filter((char) => {
    const code = char.charCodeAt(0);
    return code >= 32 && code !== 127;
  });
  return Array.from(clean.join("").trim()).slice(0, BLOG_TITLE_MAX_LENGTH).join("").trim();
}

export function blogManagementPagePath(page: number, query = ""): string {
  const search = new URLSearchParams();
  if (page > 1) search.set("page", String(page));
  if (query) search.set("q", query);
  return search.size ? `${BLOG_MANAGEMENT_PATH}?${search}` : BLOG_MANAGEMENT_PATH;
}

export function blogEditPath(id: string | number): string {
  return `${BLOG_EDIT_PATH_PREFIX}/${encodeURIComponent(String(id))}`;
}

export function blogNewDraftPath(id: string): string {
  return `${BLOG_NEW_PATH}?${new URLSearchParams({ draft: id })}`;
}

export function blogAdminLoginPath(returnTo: string): string {
  return authRetryHref("/login", returnTo);
}

export function isSaasPath(pathname: string | null): boolean {
  return pathname === SAAS_PATH || Boolean(pathname?.startsWith(`${SAAS_PATH}/`));
}

export function saasReturnTo(pathname: string | null, search: string | null): string {
  const query = new URLSearchParams(search ?? "");
  if (pathname === SAAS_CHECKLISTS_PATH) {
    const expiry = query.get("expiry");
    const confirmation = query.get("confirmation");
    const filters = new URLSearchParams();
    if (expiry === "active" || expiry === "expired") filters.set("expiry", expiry);
    if (
      confirmation === "all" ||
      confirmation === "confirmed" ||
      confirmation === "partial" ||
      confirmation === "unconfirmed"
    )
      filters.set("confirmation", confirmation);
    const q = parseChecklistListInput({ q: query.get("q") ?? "" })?.q;
    if (q) filters.set("q", q);
    return filters.size ? `${pathname}?${filters}` : pathname;
  }
  if (pathname === SAAS_TODO_PATH) {
    const content = parseString(query.get("content"), { label: "待办", max: 500 });
    const orderBy = query.get("orderBy");
    const finished = query.get("finished");
    const filters = new URLSearchParams();
    if (content) filters.set("content", content);
    if (orderBy === "asc" || orderBy === "desc") filters.set("orderBy", orderBy);
    if (finished === "true" || finished === "false") filters.set("finished", finished);
    return filters.size ? `${pathname}?${filters}` : pathname;
  }
  const draft = query.get("draft");
  if (pathname === BLOG_NEW_PATH) {
    return draft && /^[a-f0-9-]{36}$/i.test(draft) ? blogNewDraftPath(draft) : BLOG_NEW_PATH;
  }
  if (pathname === BLOG_MANAGEMENT_PATH) {
    const page = parsePositiveInt(query.get("page")) ?? 1;
    return blogManagementPagePath(page, normalizeBlogManagementSearch(query.get("q") ?? ""));
  }
  if (pathname === BLOG_DRAFTS_PATH) {
    const page = query.get("page");
    return page && /^\d{1,15}$/.test(page) ? `${pathname}?page=${page}` : pathname;
  }
  if (pathname?.startsWith(`${BLOG_EDIT_PATH_PREFIX}/`)) {
    const id = pathname.slice(BLOG_EDIT_PATH_PREFIX.length + 1);
    if (/^\d+$/.test(id)) return blogEditPath(id);
  }
  return SAAS_PATH;
}
