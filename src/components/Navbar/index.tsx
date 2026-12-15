"use client";

import { MenuIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NeuPanel } from "@/components/ui/neu-panel";
import { neuSurface } from "@/components/ui/neu-surface";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCtxAuth } from "@/providers/AuthProviders";
import { accountPageTitle } from "@/lib/auth/account-page-title";
import { SAAS_CHECKLISTS_PATH, SAAS_TODO_PATH } from "@/lib/saas/paths";
import Link from "next/link";
import { IconNeonCat } from "../Icon/presetIcon";
import { UserMenu } from "../Profile/UserMenu";
import { ThemeSwitcher } from "@/components/theme-switcher";
import PomodoroGlobalStatus from "../pomodoro/PomodoroGlobalStatus";
import { usePathname } from "next/navigation";

export default function Navbar({ routeList }: { routeList: string[] }) {
  const { hasSession, authUnavailable } = useCtxAuth();
  return <NavbarFrame routeList={routeList} canUsePrivateNav={hasSession && !authUnavailable} />;
}

export function PendingNavbar({ routeList }: { routeList: string[] }) {
  return <NavbarFrame routeList={routeList} canUsePrivateNav={false} pendingIdentity />;
}

function NavbarFrame({
  routeList,
  canUsePrivateNav,
  pendingIdentity = false,
}: {
  routeList: string[];
  canUsePrivateNav: boolean;
  pendingIdentity?: boolean;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const compactNavRef = useRef<HTMLDivElement>(null);
  const desktopNavRef = useRef<HTMLUListElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuContentRef = useRef<HTMLDivElement>(null);
  const prefetch = pendingIdentity || pathname === "/album" ? false : undefined;
  const routes = routeList
    .filter((route) => canUsePrivateNav || (route !== "todo" && route !== "checklists"))
    .map((route) => {
      const originalHref = route === "home" ? "/" : `/${route}`;
      const href =
        route === "todo"
          ? SAAS_TODO_PATH
          : route === "checklists"
            ? SAAS_CHECKLISTS_PATH
            : originalHref;
      return {
        href,
        current: pathname === href || pathname === originalHref,
        label: route === "checklists" ? "清单" : route.toUpperCase(),
      };
    });

  useEffect(() => {
    const nav = navRef.current;
    const compactNav = compactNavRef.current;
    const desktopNav = desktopNavRef.current;
    if (!nav || !compactNav || !desktopNav) return;

    let wasCompact = getComputedStyle(compactNav).display !== "none";
    let lastFocused = document.activeElement;
    let lastRoute: string | null = null;

    const rememberFocus = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement)) return;
      lastFocused = event.target;
      if (desktopNav.contains(event.target) || menuContentRef.current?.contains(event.target)) {
        lastRoute = event.target.closest("a")?.getAttribute("href") ?? lastRoute;
      }
    };

    const clearFocusAfterPointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !nav.contains(event.target) &&
        !menuContentRef.current?.contains(event.target)
      ) {
        lastFocused = null;
      }
    };

    const restoreNavigationFocus = () => {
      const compact = getComputedStyle(compactNav).display !== "none";
      if (compact === wasCompact) return;
      wasCompact = compact;

      // A breakpoint can hide the previously focused element before the resize is delivered.
      const focused =
        document.activeElement === document.body ? lastFocused : document.activeElement;
      if (compact) {
        if (desktopNav.contains(focused)) menuTriggerRef.current?.focus();
        return;
      }

      setMenuOpen(false);
      if (compactNav.contains(focused) || menuContentRef.current?.contains(focused)) {
        const links = Array.from(desktopNav.querySelectorAll("a"));
        const destination =
          links.find((link) => link.getAttribute("href") === lastRoute) ??
          links.find((link) => link.getAttribute("aria-current") === "page") ??
          links[0];
        destination?.focus();
      }
    };

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(restoreNavigationFocus) : null;
    observer?.observe(nav);
    window.addEventListener("resize", restoreNavigationFocus);
    document.addEventListener("focusin", rememberFocus);
    document.addEventListener("pointerdown", clearFocusAfterPointer, true);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", restoreNavigationFocus);
      document.removeEventListener("focusin", rememberFocus);
      document.removeEventListener("pointerdown", clearFocusAfterPointer, true);
    };
  }, []);

  return (
    <NeuPanel
      density="compact"
      layout="row"
      className="navbar @container m-0! fixed inset-x-0 top-0 z-999 items-center neu-light"
    >
      <nav
        ref={navRef}
        aria-label="主导航"
        className="flex w-full min-w-0 items-center justify-between gap-1"
      >
        <div className="flex shrink-0 items-center gap-1 @min-[72rem]:px-2">
          <IconNeonCat prefetch={prefetch} />
        </div>
        <ul
          ref={desktopNavRef}
          className="hidden items-center justify-center gap-2 p-0! @min-[72rem]:flex"
        >
          {routes.map(({ href, label, current }) => (
            <li key={href}>
              <Link
                className={neuSurface({
                  elevation: "flat",
                  className:
                    "block p-0 mx-0 my-2 aria-[current=page]:underline aria-[current=page]:underline-offset-4",
                })}
                href={href}
                prefetch={prefetch}
                aria-current={current ? "page" : undefined}
              >
                <span className="navbar-link mx-2 my-1 block rounded-md px-3 py-1 font-medium text-foreground!">
                  {label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex min-w-0 shrink-0 items-center gap-1 @min-[72rem]:gap-2 @min-[72rem]:px-2">
          {!pendingIdentity ? (
            <PomodoroGlobalStatus
              prefetch={prefetch}
              className="@max-[72rem]:mr-0 @max-[72rem]:size-[1.8125rem] @max-[72rem]:p-0"
            />
          ) : null}
          <div ref={compactNavRef} className="@min-[72rem]:hidden">
            <DropdownMenu modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button ref={menuTriggerRef} size="icon" aria-label="网站导航">
                  <MenuIcon aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                ref={menuContentRef}
                align="end"
                className="z-[1000] w-40"
                aria-label="网站导航"
                onCloseAutoFocus={(event) => {
                  if (
                    compactNavRef.current &&
                    getComputedStyle(compactNavRef.current).display === "none"
                  ) {
                    event.preventDefault();
                  }
                }}
              >
                {routes.map(({ href, label, current }) => (
                  <DropdownMenuItem asChild key={href}>
                    <Link
                      href={href}
                      prefetch={prefetch}
                      aria-current={current ? "page" : undefined}
                      className="aria-[current=page]:underline aria-[current=page]:underline-offset-4"
                    >
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <ThemeSwitcher />
          {!pendingIdentity ? (
            <UserMenu
              prefetch={prefetch}
              compact
              currentPath={pathname}
              hasVerifiedSession={canUsePrivateNav}
              showSignOut={accountPageTitle(pathname) === undefined}
            />
          ) : null}
        </div>
      </nav>
    </NeuPanel>
  );
}
