"use client";
import { useState } from "react";
import { AuthActionButton, SessionActions } from "@/components/Auth/SdkAuth";
import { AccountDetails } from "@/components/Auth/AccountDetails";
import { ProfileSetupForm } from "@/components/Auth/ProfileSetupForm";
import { Button } from "@/components/ui/button";
import { NeuPanel } from "@/components/ui/neu-panel";
import type { DemoProps } from "@/app/album/_components/catalog";

const accountEmail = "account.reader@example.test";

export default function SdkAuthDemo({ compact = false }: DemoProps) {
  const [message, setMessage] = useState("");
  const [changed, setChanged] = useState(false);
  const [loadedChange, setLoadedChange] = useState(false);
  const [sessionActive, setSessionActive] = useState(true);
  if (compact)
    return (
      <NeuPanel>
        <p>完成博客资料</p>
        <p>请确认邮箱并填写昵称。</p>
        <AuthActionButton
          kind="login"
          label="本地登录演示"
          onAction={async () => setMessage("仅更新本地演示状态。")}
        />
        {message ? <p role="status">{message}</p> : null}
      </NeuPanel>
    );
  return (
    <div className="flex flex-col gap-6">
      <section className="flex w-full max-w-xl flex-col gap-[var(--spacing-panel-gap-default)] self-center p-[var(--spacing-panel-inset-default)]">
        <h2>账号与安全</h2>
        <AccountDetails
          userId="00000000-0000-4000-8000-000000000001"
          username="本地读者"
          role="ROOT"
          contactEmail="previous.reader@example.test"
          authenticationEmail={accountEmail}
          emailDigest={"c".repeat(64)}
          submitEmailConfirmation={async () => ({
            returnTo: "/profile",
            snapshot: {
              email: accountEmail,
              emailDigest: "c".repeat(64),
              profile: { username: "本地读者", contactEmail: accountEmail },
            },
          })}
          sessionControls={
            <SessionActions
              signOutDisabled={!sessionActive}
              signOut={async () => {
                setSessionActive(false);
                return { message: "已退出本地演示会话。" };
              }}
              checkSession={async () => ({
                message: sessionActive ? "本地演示会话仍有效。" : "本地演示会话已结束。",
              })}
            />
          }
        />
      </section>
      <NeuPanel>
        <h2>登录与退出反馈</h2>
        <AuthActionButton
          kind="login"
          label="本地登录演示"
          onAction={async () => setMessage("登录按钮演示已完成，没有发送请求。")}
        />
        <AuthActionButton
          label="退出未确认演示"
          onAction={async () => {
            throw Error("SIGN_OUT_UNCONFIRMED");
          }}
        />
        {message ? <p role="status">{message}</p> : null}
      </NeuPanel>
      <NeuPanel>
        <h2>博客资料确认</h2>
        <Button className="self-start" disabled={changed} onClick={() => setChanged(true)}>
          模拟邮箱变化
        </Button>
        <ProfileSetupForm
          email={loadedChange ? "updated.reader@example.test" : "reader@example.test"}
          emailDigest={(loadedChange ? "b" : "a").repeat(64)}
          submit={async ({ emailSnapshotDigest }) =>
            emailSnapshotDigest === (changed ? "b" : "a").repeat(64)
              ? { returnTo: "/profile" }
              : { conflict: true }
          }
          reloadProfile={() => setLoadedChange(changed)}
        />
      </NeuPanel>
    </div>
  );
}
