"use client";

import { MenuIcon } from "lucide-react";
import { NeuPanel } from "@/components/ui/neu-panel";
import { neuSurface } from "@/components/ui/neu-surface";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCtxAuth, type CtxUser } from "@/providers/AuthProviders";
import Link from "next/link";
import { IconNeonCat } from "../Icon/presetIcon";
import { UserMenu } from "../Profile/UserMenu";
import { ThemeSwitcher } from "@/components/theme-switcher";
import PomodoroGlobalStatus from "../pomodoro/PomodoroGlobalStatus";
import { usePathname } from "next/navigation";

export default function Navbar({ routeList }: { routeList: string[] }) {
  const { user, authUnavailable } = useCtxAuth();
  return <NavbarFrame routeList={routeList} user={user} authUnavailable={authUnavailable} />;
}

export function PendingNavbar({ routeList }: { routeList: string[] }) {
  return <NavbarFrame routeList={routeList} user={null} authUnavailable pendingIdentity />;
}

function NavbarFrame({
  routeList,
  user,
  authUnavailable,
  pendingIdentity = false,
}: {
  routeList: string[];
  user: CtxUser | null;
  authUnavailable: boolean;
  pendingIdentity?: boolean;
}) {
  const pathname = usePathname();
  const prefetch = pendingIdentity || pathname === "/album" ? false : undefined;
  const routes = routeList
    .filter((route) => {
      if (route === "todo") return !authUnavailable && user?.role === "ROOT";
      if (route === "checklists") return !authUnavailable && Boolean(user);
      return true;
    })
    .map((route) => ({
      href: route === "home" ? "/" : `/${route}`,
      label: route === "checklists" ? "清单" : route.toUpperCase(),
    }));

  return (
    <NeuPanel
      density="compact"
      layout="row"
      className="navbar @container m-0! fixed inset-x-0 top-0 z-999 items-center neu-light"
    >
      <nav aria-label="主导航" className="flex w-full min-w-0 items-center justify-between gap-1">
        <div className="flex shrink-0 items-center gap-1 @min-[72rem]:px-2">
          <IconNeonCat prefetch={prefetch} />
          <div className="@min-[72rem]:hidden">
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button size="icon" aria-label="网站导航">
                  <MenuIcon aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="z-[1000] w-40" aria-label="网站导航">
                {routes.map(({ href, label }) => (
                  <DropdownMenuItem asChild key={href}>
                    <Link
                      href={href}
                      prefetch={prefetch}
                      aria-current={pathname === href ? "page" : undefined}
                    >
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <ul className="hidden items-center justify-center gap-2 p-0! @min-[72rem]:flex">
          {routes.map(({ href, label }) => (
            <li key={href}>
              <Link
                className={neuSurface({
                  elevation: "flat",
                  className: "block p-0 mx-0 my-2",
                })}
                href={href}
                prefetch={prefetch}
                aria-current={pathname === href ? "page" : undefined}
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
              className="@max-[72rem]:mr-0 @max-[72rem]:px-1"
            />
          ) : null}
          <ThemeSwitcher />
          {!pendingIdentity ? (
            <UserMenu prefetch={prefetch} compact />
          ) : null}
        </div>
      </nav>
    </NeuPanel>
  );
}
