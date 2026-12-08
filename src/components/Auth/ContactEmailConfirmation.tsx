import type { ReactNode } from "react";

interface ContactEmailConfirmationProps {
  contactEmail: string;
  authenticationEmail: string;
  children: ReactNode;
}

export function ContactEmailConfirmation({
  contactEmail,
  authenticationEmail,
  children,
}: ContactEmailConfirmationProps) {
  if (contactEmail === authenticationEmail) return null;

  return (
    <>
      <p className="text-sm">认证邮箱已变化，确认后才会更新博客联系邮箱。</p>
      <details open className="min-w-0">
        <summary className="w-fit cursor-pointer rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
          重新确认联系邮箱
        </summary>
        <div className="mt-3">{children}</div>
      </details>
    </>
  );
}
