"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { InputControl } from "@/components/ui/hydration-controls";
import { Tooltip } from "@/components/ui/tooltip";
import { useTheme } from "@/components/theme-provider";
import { THEMES, type Theme } from "@/lib/design-theme";
import { cn } from "@/lib/utils";

const LABELS: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  sugar: "Sugar",
  warm: "Warm",
};

const SWATCHES: Record<Theme, { bg: string; ring: string }> = {
  light: { bg: "#dbdbdb", ring: "#bababa" },
  dark: { bg: "#212121", ring: "#000000" },
  sugar: { bg: "#f0cfd0", ring: "#c47f82" },
  warm: { bg: "#fedfa8", ring: "#d8be90" },
};

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const groupName = useId();

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-background p-1.5 shadow-neu-inset-sm sm:gap-2 sm:p-2 @max-[23rem]:gap-0.5 @max-[23rem]:p-1"
    >
      {THEMES.map((themeName) => {
        const active = theme === themeName;
        return (
          <span key={themeName} className="relative size-7 shrink-0 @max-[23rem]:size-6">
            <Tooltip content={LABELS[themeName]}>
              <InputControl
                type="radio"
                name={groupName}
                value={themeName}
                checked={active}
                aria-label={LABELS[themeName]}
                onChange={() => setTheme(themeName)}
                className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0"
              />
            </Tooltip>
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 grid place-items-center rounded-full transition-shadow peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                active ? "shadow-neu-inset-sm" : "shadow-neu-raised-sm"
              )}
            >
              <span
                className="size-4 rounded-full ring-1"
                style={{
                  backgroundColor: SWATCHES[themeName].bg,
                  boxShadow: `inset 0 0 0 1px ${SWATCHES[themeName].ring}`,
                }}
              />
              {active ? (
                <span className="absolute right-0 bottom-0 grid size-3 place-items-center rounded-full bg-foreground text-background">
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
              ) : null}
            </span>
          </span>
        );
      })}
    </div>
  );
}
