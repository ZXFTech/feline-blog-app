import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { AuthActionButton } from "@/components/Auth/SdkAuth";
import { ProfileSetupForm } from "@/components/Auth/ProfileSetupForm";
it("shows an unconfirmed logout without automatically retrying", async () => {
  const action = vi.fn().mockRejectedValue(Error("SIGN_OUT_UNCONFIRMED"));
  render(<AuthActionButton label="退出当前平台" onAction={action} />);
  await userEvent.click(screen.getByRole("button", { name: "退出当前平台" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("退出尚未确认");
  expect(action).toHaveBeenCalledTimes(1);
});
it("requires explicit email confirmation and submits no role or browser identity", async () => {
  const submit = vi.fn().mockResolvedValue({ returnTo: "/profile" });
  render(
    <ProfileSetupForm email="reader@example.test" emailDigest={"a".repeat(64)} submit={submit} />
  );
  const button = screen.getByRole("button", { name: "完成博客资料" });
  expect(button).toBeDisabled();
  await userEvent.type(screen.getByLabelText(/博客昵称/), "Reader");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(button);
  expect(submit).toHaveBeenCalledWith({
    action: "complete-profile",
    username: "Reader",
    emailConfirmed: true,
    emailSnapshotDigest: "a".repeat(64),
  });
  expect(await screen.findByRole("status")).toHaveTextContent("本地演示");
});

it("associates overlong nickname feedback with the input and counts Unicode characters", async () => {
  render(<ProfileSetupForm email="reader@example.test" emailDigest={"a".repeat(64)} />);
  const nickname = screen.getByRole("textbox", { name: "博客昵称" });
  await userEvent.click(screen.getByRole("checkbox"));

  fireEvent.change(nickname, { target: { value: "a".repeat(65) } });
  expect(nickname).toHaveAttribute("aria-invalid", "true");
  expect(nickname).toHaveAccessibleDescription("博客昵称最多 64 个字符。");
  expect(screen.getByRole("button", { name: "完成博客资料" })).toBeDisabled();

  fireEvent.change(nickname, { target: { value: "🐈".repeat(64) } });
  expect(nickname).not.toHaveAttribute("aria-invalid");
  expect(screen.getByRole("button", { name: "完成博客资料" })).toBeEnabled();
});

it("offers login recovery after session expiry while preserving the allowed return destination", async () => {
  const request = vi.fn().mockResolvedValue({ ok: false, status: 401 });
  vi.stubGlobal("fetch", request);
  try {
    render(
      <ProfileSetupForm
        email="reader@example.test"
        emailDigest={"a".repeat(64)}
        returnTo="/profile"
      />
    );
    await userEvent.type(screen.getByRole("textbox", { name: "博客昵称" }), "Reader");
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "完成博客资料" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("登录会话已失效");
    expect(screen.getByRole("link", { name: "重新登录" })).toHaveAttribute(
      "href",
      "/login?returnTo=%2Fprofile"
    );
    expect(screen.getByRole("textbox", { name: "博客昵称" })).toHaveValue("Reader");
    expect(screen.getByRole("button", { name: "完成博客资料" })).toBeDisabled();
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
