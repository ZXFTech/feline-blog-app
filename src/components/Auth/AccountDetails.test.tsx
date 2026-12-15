import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { AccountDetails } from "./AccountDetails";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => vi.unstubAllGlobals());

const account = {
  userId: "local-preview-user-0000000000000000000000000001",
  username: "reader",
  role: "USER",
  contactEmail: "reader@example.test",
  authenticationEmail: "reader@example.test",
  emailDigest: "a".repeat(64),
  sessionControls: <button>退出当前平台</button>,
};

function renderAccount(authenticationEmail = account.authenticationEmail) {
  return render(<AccountDetails {...account} authenticationEmail={authenticationEmail} />);
}

it("presents the account values and keeps reconfirmation folded for matching emails", () => {
  renderAccount();

  const labels = screen.getAllByRole("term");
  expect(labels.map((label) => label.textContent)).toEqual([
    "博客昵称",
    "博客角色",
    "用户 ID",
    "当前认证邮箱",
    "博客联系邮箱",
  ]);
  expect(screen.getByText(account.userId)).toBeInTheDocument();
  expect(screen.getAllByText(account.contactEmail)).toHaveLength(2);
  expect(screen.getByText("已确认")).toBeInTheDocument();
  const disclosure = screen.getByText("重新确认联系邮箱").closest("details");
  expect(disclosure).not.toHaveAttribute("open");
  expect(
    screen.queryByText("认证邮箱已变化，确认后才会更新博客联系邮箱。")
  ).not.toBeInTheDocument();
  expect(screen.getByText("确认当前邮箱")).not.toBeVisible();
  expect(screen.getByRole("button", { name: "退出当前平台" })).toBeInTheDocument();
});

it("identifies the difference and opens confirmation when the authentication email changes", () => {
  renderAccount("changed@example.test");

  const disclosure = screen.getByText("重新确认联系邮箱").closest("details");
  expect(disclosure).toHaveAttribute("open");
  expect(screen.getByText("认证邮箱已变化，确认后才会更新博客联系邮箱。")).toBeInTheDocument();
  expect(screen.getByText("changed@example.test")).toBeInTheDocument();
  expect(screen.getByText(account.contactEmail)).toBeInTheDocument();
  expect(within(disclosure!).getByRole("button", { name: "确认当前邮箱" })).toBeInTheDocument();
});

it("updates both email values and keeps the receipt visible outside the folded form", async () => {
  const user = userEvent.setup();
  const changedEmail = "changed@example.test";
  const submitEmailConfirmation = vi.fn(async () => ({
    returnTo: "/profile",
    snapshot: {
      email: changedEmail,
      emailDigest: account.emailDigest,
      profile: { username: account.username, contactEmail: changedEmail },
    },
  }));
  render(
    <AccountDetails
      {...account}
      authenticationEmail={changedEmail}
      submitEmailConfirmation={submitEmailConfirmation}
    />
  );

  await user.click(screen.getByRole("checkbox", { name: "我确认将此邮箱保存为博客联系邮箱" }));
  await user.click(screen.getByRole("button", { name: "确认当前邮箱" }));

  expect(submitEmailConfirmation).toHaveBeenCalledOnce();
  expect(screen.getAllByText(changedEmail)).toHaveLength(2);
  expect(screen.queryByText(account.contactEmail)).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("博客联系邮箱已在本地演示中确认。");
  expect(screen.getByRole("status")).toBeVisible();
  const summary = screen.getByText("重新确认联系邮箱");
  expect(summary.closest("details")).not.toHaveAttribute("open");
  expect(summary).toHaveFocus();
});

it("displays the reread email before enabling a second confirmation", async () => {
  const user = userEvent.setup();
  const updatedEmail = "updated@example.test";
  const updatedDigest = "b".repeat(64);
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 409 }))
    .mockResolvedValueOnce(
      Response.json({
        data: {
          email: updatedEmail,
          emailDigest: updatedDigest,
          profile: { username: account.username, contactEmail: account.contactEmail },
        },
      })
    )
    .mockResolvedValueOnce(
      Response.json({
        data: {
          returnTo: "/profile",
          user: { username: account.username, email: updatedEmail },
        },
      })
    );
  vi.stubGlobal("fetch", request);
  renderAccount("changed@example.test");

  const checkbox = screen.getByRole("checkbox", { name: "我确认将此邮箱保存为博客联系邮箱" });
  const confirm = screen.getByRole("button", { name: "确认当前邮箱" });
  await user.click(checkbox);
  await user.click(confirm);
  await user.click(await screen.findByRole("button", { name: "重新读取资料" }));

  expect(screen.getByText(updatedEmail)).toBeVisible();
  expect(screen.getByText(account.contactEmail)).toBeVisible();
  expect(checkbox).toHaveFocus();
  expect(checkbox).not.toBeChecked();
  expect(confirm).toBeDisabled();

  await user.click(checkbox);
  await user.click(confirm);

  expect(JSON.parse(request.mock.calls[2][1].body)).toMatchObject({
    emailSnapshotDigest: updatedDigest,
  });
  expect(screen.getAllByText(updatedEmail)).toHaveLength(2);
  expect(screen.getByRole("status")).toHaveTextContent("博客联系邮箱已确认。");
  expect(screen.getByRole("status")).toBeVisible();
});
