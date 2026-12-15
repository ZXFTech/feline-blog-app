"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { ProfileSetupForm, type ProfileSnapshot } from "@/components/Auth/ProfileSetupForm";

interface AccountDetailsProps {
  userId: string;
  username: string;
  role: string;
  contactEmail: string;
  authenticationEmail: string;
  emailDigest: string;
  accountBinding?: string;
  submitEmailConfirmation?: ComponentProps<typeof ProfileSetupForm>["submit"];
  sessionControls: ReactNode;
}

export function AccountSessionSection({ children }: { children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-[var(--spacing-panel-gap-default)]">
      <h2 className="font-semibold">当前会话</h2>
      {children}
    </section>
  );
}

export function AccountDetails({
  userId,
  username,
  role,
  contactEmail,
  authenticationEmail,
  emailDigest,
  accountBinding,
  submitEmailConfirmation,
  sessionControls,
}: AccountDetailsProps) {
  const accountVersion = JSON.stringify([
    userId,
    username,
    contactEmail,
    authenticationEmail,
    emailDigest,
  ]);
  const [profileRead, setProfileRead] = useState<{
    version: string;
    snapshot: ProfileSnapshot | null;
  }>({ version: accountVersion, snapshot: null });
  if (profileRead.version !== accountVersion) {
    setProfileRead({ version: accountVersion, snapshot: null });
  }

  const snapshot = profileRead.version === accountVersion ? profileRead.snapshot : null;
  const currentAuthenticationEmail = snapshot?.email ?? authenticationEmail;
  const confirmedContactEmail = snapshot?.profile?.contactEmail ?? contactEmail;
  const emailChanged = confirmedContactEmail !== currentAuthenticationEmail;

  return (
    <div className="@container/account-details grid min-w-0 gap-[var(--spacing-panel-gap-comfortable)]">
      <section className="grid min-w-0 gap-2">
        <h2 className="font-semibold">基本资料</h2>
        <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-x-4 gap-y-3">
          <div className="grid min-w-0 content-start gap-1">
            <dt className="text-sm">博客昵称</dt>
            <dd className="wrap-anywhere">{snapshot?.profile?.username ?? username}</dd>
          </div>
          <div className="grid min-w-0 content-start gap-1">
            <dt className="text-sm">博客角色</dt>
            <dd className="wrap-anywhere">{role}</dd>
          </div>
          <div className="col-span-full grid min-w-0 gap-1">
            <dt className="text-sm">用户 ID</dt>
            <dd className="font-mono text-sm wrap-anywhere">{userId}</dd>
          </div>
        </dl>
      </section>

      <section className="grid min-w-0 gap-2">
        <h2 className="font-semibold">邮箱</h2>
        <dl className="grid gap-x-4 gap-y-3 @min-[24rem]/account-details:grid-cols-2">
          <div className="grid min-w-0 content-start gap-1">
            <dt className="text-sm">当前认证邮箱</dt>
            <dd className="wrap-anywhere">{currentAuthenticationEmail}</dd>
          </div>
          <div className="grid min-w-0 content-start gap-1">
            <dt className="text-sm">博客联系邮箱</dt>
            <dd className="wrap-anywhere">
              <span>{confirmedContactEmail}</span>{" "}
              <span className="text-sm font-medium whitespace-nowrap">已确认</span>
            </dd>
          </div>
        </dl>
        {emailChanged ? (
          <p className="text-sm">认证邮箱已变化，确认后才会更新博客联系邮箱。</p>
        ) : null}
        <ProfileSetupForm
          key={accountVersion}
          action="confirm-email"
          email={currentAuthenticationEmail}
          emailDigest={snapshot?.emailDigest ?? emailDigest}
          accountBinding={accountBinding}
          showEmail={false}
          emailDisclosure={{ initiallyOpen: emailChanged }}
          onProfileRead={(value) => setProfileRead({ version: accountVersion, snapshot: value })}
          submit={submitEmailConfirmation}
        />
      </section>

      <AccountSessionSection>{sessionControls}</AccountSessionSection>
    </div>
  );
}
