export function authRetryHref(
  href: "/login" | "/auth/setup",
  returnTo: string | string[] | undefined
): string {
  const params = new URLSearchParams();
  for (const value of typeof returnTo === "string" ? [returnTo] : (returnTo ?? [])) {
    params.append("returnTo", value);
  }
  return params.size ? `${href}?${params}` : href;
}
