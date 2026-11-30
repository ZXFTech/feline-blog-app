import type { Metadata } from "next";
import "material-symbols/outlined.css";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Head from "next/head";
import { Toaster } from "@/components/ProMessage";
import AuthProviders from "@/providers/AuthProviders";
import { getCurrentUser } from "@/lib/auth/userAuth";
import { PomodoroProvider } from "@/providers/PomodoroProvider";
import { ThemeProvider, ThemeScript } from "@/components/theme-provider";
import { headers } from "next/headers";
import { AssistantMount } from "@/components/assistant/assistant-panel";

export const metadata: Metadata = {
  title: "neon cat",
  description: "道阻且长,行则将至。",
};

const publicRoutes = ["home", "blog", "album", "contact", "todo"];

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = (await headers()).get("x-feline-pathname");
  const currentUser = pathname === "/album" ? null : await getCurrentUser();
  const routeList = currentUser ? [...publicRoutes, "checklists"] : publicRoutes;
  const initialUser = currentUser
    ? {
        id: currentUser.id,
        username: currentUser.username,
        email: currentUser.email,
        role: currentUser.role,
        avatar: currentUser.avatar,
      }
    : null;
  const assistantAllowed = Boolean(
    currentUser &&
    process.env.ASSISTANT_ENABLED === "true" &&
    process.env.MINIMAX_API_KEY &&
    process.env.ASSISTANT_COMPATIBILITY_VERIFIED === (process.env.MINIMAX_MODEL || "MiniMax-M2.7") &&
    (process.env.ASSISTANT_ALLOWED_USER_IDS ?? "").split(",").map((id) => id.trim()).includes(currentUser.id)
  );

  return (
    <html lang="zh-cn" suppressHydrationWarning>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </Head>
      <body>
        <ThemeScript />
        <ThemeProvider>
          <AuthProviders initialUser={initialUser}>
            <PomodoroProvider>
              <Navbar routeList={routeList} />
              {children}
              {assistantAllowed && currentUser ? <AssistantMount allowedUserId={currentUser.id} /> : null}
              <Footer />
              <Toaster richColors visibleToasts={5} />
            </PomodoroProvider>
          </AuthProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
