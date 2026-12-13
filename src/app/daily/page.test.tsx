import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Daily from "./page";

const actions = vi.hoisted(() => ({
  getDailyStatus: vi.fn(),
  getDailyRangeStatus: vi.fn(),
  updateDailyStatus: vi.fn(),
}));

vi.mock("@/db/dailyAction", () => actions);
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("date=2026-08-24"),
  usePathname: () => "/daily",
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("@/components/ProMessage", () => ({ toast: { success: vi.fn() } }));

describe("daily training", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actions.getDailyStatus.mockResolvedValue({ status: "success", data: null });
    actions.getDailyRangeStatus.mockResolvedValue({ status: "success", data: [] });
    actions.updateDailyStatus.mockResolvedValue({ status: "success" });
  });

  it("saves a workout on the date shown and refreshes the day and week", async () => {
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");

    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    expect(screen.getByText("添加训练记录 · 2026-08-24")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "项目名称" }), "深蹲");
    await user.type(screen.getByRole("spinbutton", { name: "消耗 (kcal)" }), "0");
    await user.click(screen.getByRole("button", { name: "添加训练" }));

    await waitFor(() => {
      expect(actions.updateDailyStatus).toHaveBeenCalledWith({
        date: "2026-08-24",
        workouts: [
          {
            name: "深蹲",
            sets: expect.arrayContaining([expect.objectContaining({ calories: 0 })]),
          },
        ],
      });
      expect(actions.getDailyStatus).toHaveBeenNthCalledWith(2, "2026-08-24");
      expect(actions.getDailyRangeStatus).toHaveBeenNthCalledWith(2, "2026-08-23", "2026-08-29");
    });
  });

  it("keeps the form values when saving fails", async () => {
    actions.updateDailyStatus.mockResolvedValue({
      status: "temporary_failure",
      message: "请稍后重试",
    });
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");
    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    const name = screen.getByRole("textbox", { name: "项目名称" });
    await user.type(name, "卧推");
    await user.click(screen.getByRole("button", { name: "添加训练" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("请稍后重试");
    expect(name).toHaveValue("卧推");
  });

  it("lets a successful day remain usable when weekly history needs retry", async () => {
    const { promise, resolve } = Promise.withResolvers<{ status: "success"; data: [] }>();
    actions.getDailyRangeStatus
      .mockResolvedValueOnce({ status: "temporary_failure", message: "本周记录暂时无法读取" })
      .mockReturnValueOnce(promise);
    const user = userEvent.setup();
    render(<Daily />);

    expect(await screen.findByRole("alert")).toHaveTextContent("本周记录暂时无法读取");
    await screen.findByText("所选日期暂无训练");
    expect(screen.getByRole("button", { name: "添加新训练" })).toBeEnabled();
    const retry = screen.getByRole("button", { name: "重试读取本周记录" });
    await user.click(retry);

    await waitFor(() => expect(actions.getDailyRangeStatus).toHaveBeenCalledTimes(2));
    expect(retry).toHaveAttribute("aria-busy", "true");
    expect(retry).toBeDisabled();
    expect(actions.getDailyStatus).toHaveBeenCalledOnce();
    resolve({ status: "success", data: [] });
    await waitFor(() => expect(retry).not.toBeInTheDocument());
  });

  it("keeps week navigation usable while day and week data are pending", () => {
    actions.getDailyStatus.mockImplementation(() => new Promise(() => {}));
    actions.getDailyRangeStatus.mockImplementation(() => new Promise(() => {}));
    const { container } = render(<Daily />);

    expect(screen.getByRole("button", { name: "上一周" })).toBeEnabled();
    expect(screen.getByText("正在读取本周训练记录…")).toHaveClass("sr-only");
    expect(screen.getByText("正在读取当天训练记录…")).toHaveClass("sr-only");
    expect(container.querySelectorAll('[aria-busy="true"] [data-slot="skeleton"]')).toHaveLength(12);
  });

  it("does not offer the write form when the day read is forbidden", async () => {
    actions.getDailyStatus.mockResolvedValue({ status: "forbidden", message: "没有权限" });
    render(<Daily />);

    expect(await screen.findByRole("alert")).toHaveTextContent("没有权限");
    expect(screen.getByRole("button", { name: "添加新训练" })).toBeDisabled();
    expect(actions.updateDailyStatus).not.toHaveBeenCalled();
  });

});
