const accountPageTitles = new Map([
  ["/login", "登录 neon cat"],
  ["/register", "通过用户中心创建账号"],
  ["/profile", "账号与安全"],
  ["/auth/setup", "完成博客资料"],
  ["/auth/error", "认证未完成"],
  ["/maintenance", "业务状态"],
]);

export function accountPageTitle(pathname: string | null): string | undefined {
  return pathname ? accountPageTitles.get(pathname) : undefined;
}
