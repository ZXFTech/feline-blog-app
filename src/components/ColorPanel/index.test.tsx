import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ColorPanel from "@/components/ColorPanel";

describe("tag color keyboard operation", () => {
  it("opens a named color picker and selects a real color with the keyboard", async () => {
    const user = userEvent.setup();
    const picked = vi.fn();
    render(<ColorPanel color="" onColorPicked={picked} />);
    const trigger = screen.getByRole("button", { name: "选择标签颜色" });
    trigger.focus();
    await user.keyboard("{Enter}");
    const palette = await screen.findByRole("dialog", { name: "标签颜色" });
    const swatch = within(palette).getByRole("button", { name: "选择 blue-500 颜色" });
    swatch.focus();
    await user.keyboard("{Enter}");
    expect(picked).toHaveBeenCalledWith(expect.any(String));
    expect(picked.mock.calls.at(-1)?.[0]).not.toBe("");
    expect(screen.queryByRole("dialog", { name: "标签颜色" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.keyboard("{Enter}{Escape}");
    expect(screen.queryByRole("dialog", { name: "标签颜色" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  }, 15_000);

  it("keeps all 168 filtered colors accessible without applying a family selection", async () => {
    const user = userEvent.setup();
    const picked = vi.fn();
    render(<ColorPanel color="" onColorPicked={picked} colorFilter={{ i: 5, j: 3 }} />);
    await user.click(screen.getByRole("button", { name: "选择标签颜色" }));
    const palette = await screen.findByRole("dialog", { name: "标签颜色" });
    const families = within(within(palette).getByRole("group", { name: "色系" })).getAllByRole(
      "button"
    );
    expect(families).toHaveLength(21);

    const shades = new Set<string | null>();
    for (const family of families) {
      await user.click(family);
      const group = within(palette).getByRole("group", { name: /深浅$/ });
      const shadeButtons = within(group).getAllByRole("button");
      expect(shadeButtons).toHaveLength(8);
      for (const shade of shadeButtons) shades.add(shade.getAttribute("aria-label"));
    }

    expect(shades.size).toBe(168);
    expect(picked).not.toHaveBeenCalled();
    await user.click(within(palette).getByRole("button", { name: "选择 rose-950 颜色" }));
    expect(picked).toHaveBeenCalledWith("oklch(27.1% 0.105 12.094)");
  }, 15_000);
});
