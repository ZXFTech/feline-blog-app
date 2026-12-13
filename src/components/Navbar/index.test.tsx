import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Navbar, { PendingNavbar } from ".";

const auth = vi.hoisted(() => ({ user: null as { role: string } | null, authUnavailable: false }));

vi.mock("@/providers/AuthProviders", () => ({ useCtxAuth: () => auth }));
vi.mock("@/components/theme-switcher", () => ({ ThemeSwitcher: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/album" }));
vi.mock("../Profile/UserMenu", () => ({
  UserMenu: ({ prefetch }: { prefetch?: boolean }) => (
    <span data-testid="user-menu-prefetch">{String(prefetch)}</span>
  ),
}));
vi.mock("../Icon/presetIcon", () => ({
  IconNeonCat: ({ prefetch }: { prefetch?: boolean }) => (
    <span data-testid="cat-prefetch">{String(prefetch)}</span>
  ),
}));
vi.mock("../pomodoro/PomodoroGlobalStatus", () => ({
  default: ({ prefetch }: { prefetch?: boolean }) => (
    <span data-testid="pomodoro-prefetch">{String(prefetch)}</span>
  ),
}));

describe("Navbar", () => {
  it("keeps native navigation links inside a contained responsive bar", () => {
    const { container } = render(<Navbar routeList={["home", "blog"]} />);

    const home = screen.getByRole("link", { name: "HOME" });
    const blog = screen.getByRole("link", { name: "BLOG" });
    expect(home).toHaveAttribute("href", "/");
    expect(blog).toHaveAttribute("href", "/blog");
    expect(screen.getByTestId("cat-prefetch")).toHaveTextContent("false");
    expect(screen.getByTestId("pomodoro-prefetch")).toHaveTextContent("false");
    expect(screen.getByTestId("user-menu-prefetch")).toHaveTextContent("false");
    expect(home).toHaveClass("bg-background", "shadow-none");
    expect(blog).toHaveClass("bg-background", "shadow-none");
    expect(home.parentElement?.tagName).toBe("LI");
    expect(home.parentElement).not.toHaveAttribute("role", "button");
    expect(container.querySelector(".navbar")).toHaveClass(
      "@container",
      "p-[var(--spacing-panel-inset-compact)]",
      "gap-[var(--spacing-panel-gap-compact)]"
    );
  });

  it("tracks current permissions for checklist and Todo links", () => {
    const routeList = ["home", "todo", "checklists"];
    const { rerender } = render(<Navbar routeList={routeList} />);
    expect(screen.queryByRole("link", { name: "TODO" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "清单" })).not.toBeInTheDocument();

    auth.user = { role: "USER" };
    rerender(<Navbar routeList={routeList} />);
    expect(screen.queryByRole("link", { name: "TODO" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "清单" })).toHaveAttribute("href", "/checklists");

    auth.user = { role: "ROOT" };
    rerender(<Navbar routeList={routeList} />);
    expect(screen.getByRole("link", { name: "TODO" })).toHaveAttribute("href", "/todo");

    auth.user = null;
    rerender(<Navbar routeList={routeList} />);
    expect(screen.queryByRole("link", { name: "TODO" })).not.toBeInTheDocument();
  });

  it("keeps public navigation available during identity verification", () => {
    render(<PendingNavbar routeList={["home", "blog", "todo", "checklists"]} />);

    expect(screen.getByRole("navigation", { name: "主导航" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "BLOG" })).toHaveAttribute("href", "/blog");
    expect(screen.queryByRole("link", { name: "清单" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("user-menu-prefetch")).not.toBeInTheDocument();
    expect(screen.queryByTestId("pomodoro-prefetch")).not.toBeInTheDocument();
  });
});
