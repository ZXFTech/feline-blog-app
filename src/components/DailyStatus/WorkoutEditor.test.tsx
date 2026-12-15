import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import WorkoutEditor from "./WorkoutEditor";

describe("training editor", () => {
  it("shows the strength defaults and drops strength fields when saving cardio", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<WorkoutEditor visible date="2026-08-24" onClose={vi.fn()} onSubmit={onSubmit} />);

    const dialog = within(screen.getByRole("dialog", { name: "添加训练记录 · 2026-08-24" }));
    expect(dialog.getByRole("textbox", { name: "项目名称" })).toHaveValue("全身锻炼");
    expect(dialog.getByRole("radio", { name: "力量训练" })).toBeChecked();
    expect(dialog.getByRole("spinbutton", { name: "组数" })).toHaveValue(2);
    await user.type(dialog.getByRole("spinbutton", { name: /重量/ }), "12.5");
    await user.click(dialog.getByRole("radio", { name: "有氧训练" }));

    expect(dialog.getByRole("spinbutton", { name: "时长 (分钟)" })).toHaveValue(30);
    expect(dialog.queryByRole("spinbutton", { name: "组数" })).not.toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "添加训练" }));

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      workoutType: "cardio",
      workoutItemName: "全身锻炼",
      duration_minutes: 30,
      calories_burned: 300,
      reps: 0,
      sets: 1,
      weight_kg: undefined,
    });
  });

  it("associates a numeric validation error with its field and focuses the field", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<WorkoutEditor visible date="2026-08-24" onClose={vi.fn()} onSubmit={onSubmit} />);

    const duration = screen.getByRole("spinbutton", { name: "每组时长 (分钟)" });
    await user.clear(duration);
    await user.type(duration, "1.5");
    const submit = screen.getByRole("button", { name: "添加训练" });
    await user.click(submit);

    expect(duration).toHaveAttribute("aria-invalid", "true");
    expect(duration).toHaveAccessibleDescription("请输入整数");
    expect(duration).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(duration);
    await user.type(duration, "23");
    await user.click(submit);
    expect(duration).not.toHaveAttribute("aria-invalid");
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ workoutType: "strength", duration_minutes: 23, sets: 2 })
    );
  });
});
