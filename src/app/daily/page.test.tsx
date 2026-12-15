import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Daily, { type DailyData } from "./page";
import { actionResult, type ActionResult } from "@/lib/server/actionResult";

const actions = vi.hoisted(() => ({
  getDailyStatus: vi.fn(),
  getDailyRangeStatus: vi.fn(),
  updateDailyStatus: vi.fn(),
}));
const navigation = vi.hoisted(() => ({ params: new URLSearchParams(), replace: vi.fn() }));

vi.mock("@/db/dailyAction", () => actions);
vi.mock("next/navigation", () => ({
  useSearchParams: () => navigation.params,
  usePathname: () => "/daily",
  useRouter: () => ({ replace: navigation.replace }),
}));
vi.mock("@/components/ProMessage", () => ({ toast: { success: vi.fn() } }));

describe("daily training", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigation.params = new URLSearchParams("date=2026-08-24");
    actions.getDailyStatus.mockResolvedValue({ status: "success", data: null });
    actions.getDailyRangeStatus.mockResolvedValue({ status: "success", data: [] });
    actions.updateDailyStatus.mockResolvedValue({ status: "success" });
  });

  afterEach(() => vi.useRealTimers());

  it("saves a workout on the date shown and refreshes the day and week", async () => {
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");

    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    expect(screen.getByText("添加训练记录 · 2026-08-24")).toBeInTheDocument();
    expect(screen.queryByLabelText("备注")).not.toBeInTheDocument();
    const name = screen.getByRole("textbox", { name: "项目名称" });
    const calories = screen.getByRole("spinbutton", { name: "每组消耗 (kcal)" });
    await user.clear(name);
    await user.type(name, "深蹲");
    await user.clear(calories);
    await user.type(calories, "0");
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
    await user.clear(name);
    await user.type(name, "卧推");
    await user.click(screen.getByRole("button", { name: "添加训练" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("请稍后重试");
    expect(name).toHaveValue("卧推");
  });

  it("saves an aerobic session once with no strength metrics", async () => {
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");

    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    await user.click(screen.getByRole("radio", { name: "有氧训练" }));
    await user.click(screen.getByRole("button", { name: "添加训练" }));

    expect(actions.updateDailyStatus).toHaveBeenCalledExactlyOnceWith({
      date: "2026-08-24",
      workouts: [{ name: "全身锻炼", sets: [{ reps: null, duration: 30, calories: 300 }] }],
    });
  });

  it("keeps save busy after a lost response until the submitted day has been reread", async () => {
    const read = Promise.withResolvers<ActionResult<DailyData | null>>();
    actions.getDailyStatus
      .mockResolvedValueOnce(actionResult.success(null))
      .mockReturnValueOnce(read.promise);
    actions.updateDailyStatus.mockRejectedValueOnce(new Error("connection lost"));
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");
    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    const name = screen.getByRole("textbox", { name: "项目名称" });
    const save = screen.getByRole("button", { name: "添加训练" });
    await user.clear(name);
    await user.type(name, "深蹲");
    await user.click(save);

    await waitFor(() => expect(actions.getDailyStatus).toHaveBeenNthCalledWith(2, "2026-08-24"));
    expect(save).toHaveAttribute("aria-busy", "true");
    expect(save).toBeDisabled();
    await user.click(save);
    expect(actions.updateDailyStatus).toHaveBeenCalledOnce();
    expect(actions.getDailyRangeStatus).toHaveBeenCalledOnce();

    read.resolve(
      actionResult.success({
        createdAt: new Date("2026-08-24T00:00:00Z"),
        workouts: [{ name: "本次待核对训练", sets: [{ duration: 20, calories: 30 }] }],
      })
    );
    expect(await screen.findByText(/已重新读取当天记录/)).toHaveAttribute("role", "status");
    expect(screen.getAllByText("本次待核对训练")).toHaveLength(2);
    expect(save).toBeEnabled();
    expect(name).toHaveValue("深蹲");
    expect(actions.updateDailyStatus).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(actions.getDailyRangeStatus).toHaveBeenNthCalledWith(2, "2026-08-23", "2026-08-29")
    );
    expect(actions.getDailyStatus).toHaveBeenCalledTimes(2);
  });

  it("preserves a failed verification and unlocks save only after a read-only retry succeeds", async () => {
    const retryRead = Promise.withResolvers<ActionResult<DailyData | null>>();
    actions.getDailyStatus
      .mockResolvedValueOnce(actionResult.success(null))
      .mockResolvedValueOnce(actionResult.failure("temporary_failure", "暂时无法读取日常记录"))
      .mockReturnValueOnce(retryRead.promise);
    actions.updateDailyStatus.mockRejectedValueOnce(new Error("connection lost"));
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");
    const open = screen.getByRole("button", { name: "添加新训练" });
    await user.click(open);
    const name = screen.getByRole("textbox", { name: "项目名称" });
    await user.clear(name);
    await user.type(name, "卧推");
    await user.click(screen.getByRole("button", { name: "添加训练" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "保存结果未知。暂时无法读取日常记录"
    );
    expect(name).toHaveValue("卧推");
    expect(screen.getByRole("button", { name: "添加训练" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "取消" }));
    await user.click(open);
    const save = screen.getByRole("button", { name: "添加训练" });
    expect(save).toBeDisabled();
    const retry = screen.getByRole("button", { name: "重试读取当天记录" });
    await user.click(retry);
    expect(retry).toHaveAttribute("aria-busy", "true");
    expect(save).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("暂时无法读取日常记录");
    await user.click(save);
    expect(actions.updateDailyStatus).toHaveBeenCalledOnce();

    retryRead.resolve(actionResult.success(null));
    expect(await screen.findByText(/已重新读取当天记录/)).toBeInTheDocument();
    expect(save).toBeEnabled();
    expect(retry).not.toBeInTheDocument();
    expect(actions.getDailyStatus).toHaveBeenNthCalledWith(3, "2026-08-24");
    expect(actions.updateDailyStatus).toHaveBeenCalledOnce();
  });

  it("restores focus to the page heading if the editor trigger becomes unavailable", async () => {
    actions.getDailyStatus
      .mockResolvedValueOnce(actionResult.success(null))
      .mockResolvedValueOnce(actionResult.failure("forbidden", "没有权限读取当天记录"));
    actions.updateDailyStatus.mockRejectedValueOnce(new Error("connection lost"));
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");
    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    const form = within(screen.getByRole("dialog"));
    await user.click(form.getByRole("button", { name: "添加训练" }));
    await form.findByText(/保存结果未知。没有权限/);
    await user.click(form.getByRole("button", { name: "取消" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "每日训练" })).toHaveFocus());
    expect(screen.getByRole("button", { name: "添加新训练" })).toBeDisabled();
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
    expect(container.querySelectorAll('[aria-busy="true"] [data-slot="skeleton"]')).toHaveLength(
      11
    );
  });

  it("uses the same date for the week selection, detail, and editor after moving a week", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Daily />);
    await screen.findByText("所选日期暂无训练");

    await user.click(screen.getByRole("button", { name: "上一周" }));
    expect(navigation.replace).toHaveBeenCalledWith("/daily?date=2026-08-17", { scroll: false });
    navigation.params = new URLSearchParams("date=2026-08-17");
    rerender(<Daily />);

    await screen.findByText("所选日期暂无训练");
    expect(screen.getByRole("button", { name: "2026年8月17日 周一" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("heading", { name: "2026年8月17日训练" })).toBeInTheDocument();
    expect(actions.getDailyRangeStatus).toHaveBeenLastCalledWith("2026-08-16", "2026-08-22");
    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    expect(screen.getByRole("dialog", { name: "添加训练记录 · 2026-08-17" })).toBeInTheDocument();
  });

  it("uses the local calendar date for the default date and return-to-today action", async () => {
    vi.setSystemTime(new Date(2026, 7, 25, 0, 30));
    navigation.params = new URLSearchParams();
    const user = userEvent.setup();
    render(<Daily />);
    await screen.findByText("所选日期暂无训练");
    expect(actions.getDailyStatus).toHaveBeenCalledWith("2026-08-25");

    await user.click(screen.getByRole("button", { name: "回到今天" }));
    expect(navigation.replace).toHaveBeenCalledWith("/daily?date=2026-08-25", { scroll: false });
  });

  it("keeps the existing day and week visible during a save refresh and after refresh fails", async () => {
    const day = Promise.withResolvers<ActionResult<DailyData | null>>();
    const week = Promise.withResolvers<ActionResult<DailyData[]>>();
    const existing = {
      date: new Date("2026-08-24T00:00:00Z"),
      workouts: [
        { name: "已有训练", sets: [{ duration: 23, reps: 8, weight: 12.5, calories: 30 }] },
      ],
    };
    actions.getDailyStatus
      .mockResolvedValueOnce(actionResult.success(existing))
      .mockReturnValueOnce(day.promise);
    actions.getDailyRangeStatus
      .mockResolvedValueOnce(actionResult.success([existing]))
      .mockReturnValueOnce(week.promise);
    const user = userEvent.setup();
    render(<Daily />);

    await screen.findByText("已有训练");
    await user.click(screen.getByRole("button", { name: "添加新训练" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "添加训练" }));

    await waitFor(() => expect(actions.getDailyRangeStatus).toHaveBeenCalledTimes(2));
    expect(screen.getByText("已有训练")).toBeVisible();
    const selected = screen.getByRole("button", { name: /2026年8月24日 周一.*23 分钟/ });
    expect(selected).toBeVisible();

    day.resolve(actionResult.failure("temporary_failure", "当天记录更新失败"));
    week.resolve(actionResult.failure("temporary_failure", "本周记录更新失败"));
    expect(await screen.findByText("当天记录更新失败")).toBeVisible();
    expect(await screen.findByText("本周记录更新失败")).toBeVisible();
    expect(screen.getByText("已有训练")).toBeVisible();
    expect(selected).toBeVisible();
    expect(screen.queryByText("所选日期暂无训练")).not.toBeInTheDocument();
  });

  it("does not offer the write form when the day read is forbidden", async () => {
    actions.getDailyStatus.mockResolvedValue({ status: "forbidden", message: "没有权限" });
    render(<Daily />);

    expect(await screen.findByRole("alert")).toHaveTextContent("没有权限");
    expect(screen.getByRole("button", { name: "添加新训练" })).toBeDisabled();
    expect(actions.updateDailyStatus).not.toHaveBeenCalled();
  });

  it("offers one login action without retry controls when both reads require login", async () => {
    const blocked = { status: "unauthenticated", message: "请使用用户中心登录" };
    actions.getDailyStatus.mockResolvedValue(blocked);
    actions.getDailyRangeStatus.mockResolvedValue(blocked);
    render(<Daily />);

    expect(await screen.findByRole("link", { name: "前往登录" })).toHaveAttribute("href", "/login");
    expect(screen.getAllByText(blocked.message)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /重试/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "添加新训练" })).toBeDisabled();
  });
});
