import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/userAuth";
import { authRetryHref } from "@/lib/auth/sdk/retry-href";
import { blogAdminLoginPath, saasReturnTo } from "@/lib/blog/management-paths";

export const requireSaasSession = cache(async () => {
  const auth = await requireAuth();
  if (auth.status === "unauthenticated" || auth.status === "forbidden") {
    const request = await headers();
    const target = saasReturnTo(
      request.get("x-feline-pathname"),
      request.get("x-feline-saas-search")
    );
    redirect(
      auth.status === "unauthenticated"
        ? blogAdminLoginPath(target)
        : authRetryHref("/auth/setup", target)
    );
  }
  return auth;
});
