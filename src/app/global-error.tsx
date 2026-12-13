"use client";

import "./globals.css";
import { AppErrorState } from "@/app/_components/AppErrorState";
import { ThemeProvider, ThemeScript } from "@/components/theme-provider";
import { DEFAULT_THEME, themeAttributes } from "@/lib/design-theme";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="zh-CN" {...themeAttributes(DEFAULT_THEME)} suppressHydrationWarning>
      <body>
        <title>页面暂时无法加载 · neon cat</title>
        <ThemeScript />
        <ThemeProvider>
          <AppErrorState retry={retry} />
        </ThemeProvider>
      </body>
    </html>
  );
}
