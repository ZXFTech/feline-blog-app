import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WeeklyView } from "./WeeklyView";

function renderWeek() {
  const onSelectDate = vi.fn();
  render(
    <WeeklyView
      loading={false}
      weeklyStatus={[]}
      selectedDate={new Date("2026-08-24T00:00:00Z")}
      onSelectDate={onSelectDate}
      onToday={vi.fn()}
    />
  );
  return onSelectDate;
}

describe("WeeklyView", () => {
  it("renders seven native date buttons and marks the selected date", () => {
    renderWeek();

    const selectedButton = screen.getByRole("button", { pressed: true });
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(6);
    expect(selectedButton).toHaveAccessibleName("2026年8月24日 周一");
    expect(selectedButton).toHaveAttribute("type", "button");
    expect(selectedButton.querySelector(".lucide-check")).toBeInTheDocument();
  });

  it("selects the focused date once per Enter or Space activation", async () => {
    const user = userEvent.setup();
    const onSelectDate = renderWeek();

    screen.getByRole("button", { pressed: true }).focus();
    await user.keyboard("{Enter}");
    expect(onSelectDate).toHaveBeenLastCalledWith("2026-08-24");
    expect(onSelectDate).toHaveBeenCalledTimes(1);

    await user.keyboard(" ");
    expect(onSelectDate).toHaveBeenCalledTimes(2);
  });

  it("selects the clicked date once", async () => {
    const user = userEvent.setup();
    const onSelectDate = renderWeek();
    await user.click(screen.getByRole("button", { name: "2026年8月23日 周日" }));

    expect(onSelectDate).toHaveBeenCalledExactlyOnceWith("2026-08-23");
  });
});
