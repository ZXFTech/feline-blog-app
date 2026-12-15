import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider, useTheme } from "@/components/theme-provider";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { themeAttributes } from "@/lib/design-theme";

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    for (const [name, value] of Object.entries(themeAttributes("light"))) {
      document.documentElement.setAttribute(name, value);
    }
  });

  it("persists and applies the selected theme attributes", async () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );
    await userEvent.click(screen.getByRole("radio", { name: "Sugar" }));
    expect(localStorage.getItem("donmiss-theme")).toBe("sugar");
    expect(document.documentElement).toHaveAttribute("data-design-theme", "feline");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement).toHaveAttribute("data-theme-preset", "sugar");
  });

  it("restores the persisted theme in both the document and switcher state", async () => {
    localStorage.setItem("donmiss-theme", "warm");

    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(await screen.findByRole("radio", { name: "Warm", checked: true })).toBeChecked();
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement).toHaveAttribute("data-theme-preset", "warm");
  });

  it("shows a check on the selected swatch and a visible label on keyboard focus", async () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(screen.getByRole("radiogroup", { name: "Theme" })).toHaveClass("shadow-neu-inset-sm");
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    const lightRadio = screen.getByRole("radio", { name: "Light", checked: true });
    expect(lightRadio).toHaveAttribute("type", "radio");
    expect(lightRadio.nextElementSibling).toHaveClass("shadow-neu-inset-sm");
    expect(lightRadio.nextElementSibling?.querySelector(".lucide-check")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Dark" })).toHaveClass("cursor-pointer");

    await userEvent.tab();
    expect(lightRadio).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Light");
    await userEvent.keyboard("{Escape}");
    expect(lightRadio).toHaveFocus();
  });

  it("enables the global color transition for 800ms after a theme change", () => {
    vi.useFakeTimers();
    try {
      render(
        <ThemeProvider>
          <ThemeSwitcher />
        </ThemeProvider>
      );

      fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
      expect(document.documentElement).toHaveAttribute("data-theme", "dark");
      expect(document.documentElement).toHaveClass("theme-transitioning");

      vi.advanceTimersByTime(799);
      expect(document.documentElement).toHaveClass("theme-transitioning");

      vi.advanceTimersByTime(1);
      expect(document.documentElement).not.toHaveClass("theme-transitioning");
    } finally {
      vi.useRealTimers();
    }
  });

  it("covers: AC-4 restarts the 800ms window after a consecutive switch", () => {
    vi.useFakeTimers();
    try {
      render(
        <ThemeProvider>
          <ThemeSwitcher />
        </ThemeProvider>
      );

      fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
      act(() => vi.advanceTimersByTime(500));
      fireEvent.click(screen.getByRole("radio", { name: "Warm" }));
      act(() => vi.advanceTimersByTime(799));
      expect(document.documentElement).toHaveAttribute("data-theme", "light");
      expect(document.documentElement).toHaveAttribute("data-theme-preset", "warm");
      expect(document.documentElement).toHaveClass("theme-transitioning");

      act(() => vi.advanceTimersByTime(1));
      expect(document.documentElement).not.toHaveClass("theme-transitioning");
    } finally {
      vi.useRealTimers();
    }
  });

  it("covers: AC-4 removes the transition marker when the provider unmounts", () => {
    vi.useFakeTimers();
    try {
      const { unmount } = render(
        <ThemeProvider>
          <ThemeSwitcher />
        </ThemeProvider>
      );
      fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
      expect(document.documentElement).toHaveClass("theme-transitioning");

      unmount();
      expect(document.documentElement).not.toHaveClass("theme-transitioning");
    } finally {
      vi.useRealTimers();
    }
  });

  it("covers: AC-4 ignores invalid and legacy stored themes", async () => {
    localStorage.setItem("donmiss-theme", "unknown");
    localStorage.setItem("feline-blog-theme", "dark");
    render(
      <ThemeProvider>
        <ThemeSwitcher />
      </ThemeProvider>
    );

    expect(await screen.findByRole("radio", { name: "Light", checked: true })).toBeChecked();
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement).toHaveAttribute("data-theme-preset", "default");
  });

  it("covers: AC-4 rejects theme consumers outside the provider", () => {
    function ThemeConsumer() {
      useTheme();
      return null;
    }

    expect(() => render(<ThemeConsumer />)).toThrow("useTheme must be used within a ThemeProvider");
  });
});
