"use client";

import { useRef, useState } from "react";
import colors from "tailwindcss/colors";
import Icon from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { Button as ForAIButton } from "@/components/ui/forai/button";
import { neuSurface } from "@/components/ui/neu-surface";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const familyLabels: Record<string, string> = {
  slate: "岩灰",
  gray: "冷灰",
  zinc: "锌灰",
  neutral: "中性灰",
  stone: "石灰",
  mauve: "灰紫",
  olive: "橄榄",
  mist: "雾灰",
  taupe: "灰褐",
  red: "红色",
  orange: "橙色",
  amber: "琥珀",
  yellow: "黄色",
  lime: "黄绿",
  green: "绿色",
  emerald: "翠绿",
  teal: "蓝绿",
  cyan: "青色",
  sky: "天蓝",
  blue: "蓝色",
  indigo: "靛蓝",
  violet: "蓝紫",
  purple: "紫色",
  fuchsia: "品红",
  pink: "粉色",
  rose: "玫红",
};

const colorFamilies = Object.entries(colors).flatMap(([name, palette]) =>
  typeof palette === "object"
    ? [
        {
          name,
          label: familyLabels[name] ?? name,
          preview: palette[500],
          shades: Object.entries(palette).map(([step, value]) => ({
            name: `${name}-${step}`,
            value,
          })),
        },
      ]
    : []
);

interface Props {
  onColorPicked: (targetColor: string) => void;
  color: string;
  foraiControls?: boolean;
  colorFilter?: {
    i: number;
    j: number;
  };
}

function ColorSwatch({
  label,
  value,
  pressed,
  onClick,
}: {
  label: string;
  value: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      className="grid h-8 min-w-0 cursor-pointer place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring pointer-coarse:h-11"
      style={{ backgroundColor: value }}
      onClick={onClick}
    >
      {pressed ? (
        <span className="grid size-4 place-items-center rounded-full bg-popover text-xs text-popover-foreground">
          <Icon icon="check" />
        </span>
      ) : null}
    </button>
  );
}

export default function ColorPanel({
  onColorPicked,
  color,
  colorFilter = { i: 0, j: 0 },
  foraiControls = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [familyName, setFamilyName] = useState<string>();
  const [portalContainer, setPortalContainer] = useState<HTMLElement>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const families = colorFamilies
    .filter((_, index) => index >= colorFilter.i)
    .map((family) => ({
      ...family,
      shades: family.shades.filter((_, index) => index >= colorFilter.j),
    }))
    .filter((family) => family.shades.length > 0);
  const currentFamily =
    families.find((family) => family.name === familyName) ??
    families.find((family) => family.shades.some((shade) => shade.value === color)) ??
    families.find((family) => family.name === "blue") ??
    families[0];

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setFamilyName(undefined);
          setPortalContainer(
            triggerRef.current?.closest<HTMLElement>("[data-theme-preview]") ?? undefined
          );
        }
        setOpen(nextOpen);
      }}
    >
      <PopoverTrigger
        ref={triggerRef}
        aria-label="选择标签颜色"
        disabled={!currentFamily}
        render={
          foraiControls ? (
            <ForAIButton size="icon" variant="secondary" style={{ color }}>
              <Icon icon="format_color_text" aria-hidden="true" />
            </ForAIButton>
          ) : (
            <Button
              type="button"
              size="icon"
              className="size-9"
              style={{ color }}
              materialIcon="format_color_text"
            />
          )
        }
      />
      {currentFamily ? (
        <PopoverContent
          align="end"
          sideOffset={8}
          collisionPadding={12}
          positionMethod="fixed"
          positionerClassName="z-[1001]"
          portalContainer={portalContainer}
          className={cn(
            neuSurface(),
            "@container/color-palette scrollbar-visible max-h-(--available-height) w-[22rem] max-w-(--available-width) gap-panel-gap-default overflow-x-hidden overflow-y-auto overscroll-contain bg-popover p-panel-inset-default ring-0 motion-reduce:animate-none motion-reduce:transition-none"
          )}
        >
          <PopoverTitle className="sr-only">标签颜色</PopoverTitle>
          <div className="flex flex-col gap-panel-gap-compact" role="group" aria-label="色系">
            <span className="font-medium" aria-hidden="true">
              色系
            </span>
            <div className="grid grid-cols-7 gap-panel-gap-compact pointer-coarse:grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))]">
              {families.map((family) => (
                <ColorSwatch
                  key={family.name}
                  label={`选择色系 ${family.label}`}
                  value={family.preview}
                  pressed={family.name === currentFamily.name}
                  onClick={() => setFamilyName(family.name)}
                />
              ))}
            </div>
          </div>
          <div
            className="flex flex-col gap-panel-gap-compact"
            role="group"
            aria-label={`${currentFamily.label}深浅`}
          >
            <span className="font-medium" aria-hidden="true">
              {currentFamily.label}深浅
            </span>
            <div className="grid grid-cols-4 gap-panel-gap-compact @min-[17.5rem]/color-palette:pointer-fine:grid-cols-8 pointer-coarse:grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))]">
              {currentFamily.shades.map((shade) => (
                <ColorSwatch
                  key={shade.name}
                  label={`选择 ${shade.name} 颜色`}
                  value={shade.value}
                  pressed={shade.value === color}
                  onClick={() => {
                    onColorPicked(shade.value);
                    setOpen(false);
                  }}
                />
              ))}
            </div>
          </div>
        </PopoverContent>
      ) : null}
    </Popover>
  );
}
