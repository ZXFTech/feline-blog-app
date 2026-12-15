import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Navbar, { PendingNavbar } from ".";

const auth = vi.hoisted(() => ({ hasSession: false, authUnavailable: false }));

vi.mock("@/providers/AuthProviders", () => ({ useCtxAuth: () => auth }));
vi.mock("@/components/theme-switcher", () => ({ ThemeSwitcher: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/album" }));
vi.mock("../Profile/UserMenu", () => ({
  UserMenu: ({
    prefetch,
    hasVerifiedSession,
    currentPath,
  }: {
    prefetch?: boolean;
    hasVerifiedSession?: boolean;
    currentPath?: string | null;
  }) => (
    <span
      data-testid="user-menu-prefetch"
      data-verified-session={String(hasVerifiedSession)}
      data-current-path={currentPath}
    >
      {String(prefetch)}
    </span>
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
    expect(screen.getByTestId("user-menu-prefetch")).toHaveAttribute("data-current-path", "/album");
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
    const userMenu = screen.getByTestId("user-menu-prefetch");
    expect(userMenu).toHaveAttribute("data-verified-session", "false");
    expect(screen.queryByRole("link", { name: "TODO" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "清单" })).not.toBeInTheDocument();

    auth.hasSession = true;
    rerender(<Navbar routeList={routeList} />);
    expect(userMenu).toHaveAttribute("data-verified-session", "true");
    expect(screen.getByRole("link", { name: "TODO" })).toHaveAttribute("href", "/saas/todo");
    expect(screen.getByRole("link", { name: "清单" })).toHaveAttribute("href", "/saas/checklists");

    auth.authUnavailable = true;
    rerender(<Navbar routeList={routeList} />);
    expect(userMenu).toHaveAttribute("data-verified-session", "false");
    expect(screen.queryByRole("link", { name: "TODO" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "清单" })).not.toBeInTheDocument();
    auth.hasSession = false;
    auth.authUnavailable = false;
  });

  it("passes keyboard focus between layouts and returns it to the previously focused route", () => {
    render(<Navbar routeList={["home", "blog"]} />);

    const menuButton = screen.getByRole("button", { name: "网站导航" });
    const compactNav = menuButton.parentElement!;
    const blog = screen.getByRole("link", { name: "BLOG" });

    compactNav.style.display = "none";
    fireEvent(window, new Event("resize"));
    blog.focus();

    compactNav.style.display = "block";
    fireEvent(window, new Event("resize"));
    expect(menuButton).toHaveFocus();

    compactNav.style.display = "none";
    fireEvent(window, new Event("resize"));
    expect(blog).toHaveFocus();
  });

  it("marks the current page visually in the desktop links and the compact menu", async () => {
    render(<Navbar routeList={["home", "album"]} />);
    const album = screen.getByRole("link", { name: "ALBUM" });
    expect(album).toHaveAttribute("aria-current", "page");
    expect(album).toHaveClass("aria-[current=page]:underline");
    await userEvent.click(screen.getByRole("button", { name: "网站导航" }));
    const albumItem = await screen.findByRole("menuitem", { name: "ALBUM" });
    expect(albumItem).toHaveAttribute("aria-current", "page");
    expect(albumItem).toHaveClass("aria-[current=page]:underline");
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
