import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import FormatterPage from "./page";

const mocks = vi.hoisted(() => ({ authorize: vi.fn(), save: vi.fn(), success: vi.fn() }));
vi.mock("@/lib/auth/userAuth", () => ({ hasRootRole: mocks.authorize }));
vi.mock("@/db/promptAction", () => ({ savePrompt: mocks.save }));
vi.mock("@/components/ProMessage", () => ({ toast: { success: mocks.success } }));

const content = "a".repeat(151);
const json = JSON.stringify([{ id: "sample", prompt: { decodedPrompt: [{ content }] } }]);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.authorize.mockResolvedValue({ status: "success" });
});

it("keeps local preview available when the server denies saving", async () => {
  mocks.authorize.mockResolvedValue({ status: "unauthenticated", message: "请使用用户中心登录" });
  render(await FormatterPage());
  fireEvent.change(screen.getByLabelText("Midjourney JSON"), { target: { value: json } });
  expect(screen.getByText(content)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "保存" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "前往登录" })).toHaveAttribute("href", "/login");
  expect(mocks.save).not.toHaveBeenCalled();
});

it("announces both preview results and records skipped by the length rule", async () => {
  render(await FormatterPage());
  const mixed = JSON.stringify([
    { id: "included", prompt: { decodedPrompt: [{ content }] } },
    { id: "skipped", prompt: { decodedPrompt: [{ content: "short" }] } },
  ]);
  fireEvent.change(screen.getByLabelText("Midjourney JSON"), { target: { value: mixed } });
  expect(screen.getByRole("status")).toHaveTextContent(
    "找到 1 条提示词。已跳过 1 条不超过 150 个字符的记录。"
  );
});

it("associates invalid JSON with the field and disables saving when there are no results", async () => {
  render(await FormatterPage());
  const input = screen.getByLabelText("Midjourney JSON");
  const save = screen.getByRole("button", { name: "保存" });
  fireEvent.change(screen.getByLabelText("类别标记"), { target: { value: "示例" } });
  expect(save).toBeDisabled();

  fireEvent.change(input, { target: { value: "{" } });
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription("请输入有效的 JSON。");
  expect(save).toBeDisabled();

  fireEvent.change(input, { target: { value: "[]" } });
  expect(input).not.toHaveAttribute("aria-invalid");
  expect(screen.getByRole("status")).toHaveTextContent("没有超过 150 个字符的提示词");
  expect(save).toBeDisabled();
  expect(mocks.save).not.toHaveBeenCalled();
});

it("prevents repeat submissions and keeps input available after saving fails", async () => {
  let finishSave: (result: { status: string; message: string }) => void = () => {};
  mocks.save.mockReturnValueOnce(
    new Promise((resolve) => {
      finishSave = resolve;
    })
  );
  mocks.save.mockResolvedValueOnce({ status: "success", data: { count: 1 } });
  render(await FormatterPage());
  const input = screen.getByLabelText("Midjourney JSON");
  fireEvent.change(input, { target: { value: json } });
  fireEvent.change(screen.getByLabelText("类别标记"), { target: { value: "示例" } });
  const save = screen.getByRole("button", { name: "保存" });
  await userEvent.click(save);
  expect(save).toBeDisabled();
  expect(save.closest("form")).toHaveAttribute("aria-busy", "true");
  await userEvent.click(save);
  expect(mocks.save).toHaveBeenCalledTimes(1);
  expect(mocks.save).toHaveBeenCalledWith([{ id: "sample", content, mark: "示例" }], "midjourney");

  await act(async () => finishSave({ status: "temporary_failure", message: "暂时无法保存" }));
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法保存");
  expect(input).toHaveValue(json);
  expect(save).toBeEnabled();
  await userEvent.click(save);
  expect(mocks.success).toHaveBeenCalledWith("已保存 1 条提示词");
});
