// Adapted from the pinned assistant-ui reference (MIT). See THIRD_PARTY_NOTICES.md.
"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useDirection } from "@base-ui/react/direction-provider";
import { isValidElement, type CSSProperties, type ReactNode } from "react";
import { CircleHelpIcon } from "lucide-react";
import { Button } from "@/components/ui/forai/button";

import { cn } from "@/lib/utils";

function TooltipProvider({
  delay = 0,
  ...props
}: TooltipPrimitive.Provider.Props) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delay={delay}
      {...props}
    />
  );
}

function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}

function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

function TooltipContent({
  anchor,
  className,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<
    TooltipPrimitive.Positioner.Props,
    "anchor" | "align" | "alignOffset" | "side" | "sideOffset"
  >) {
  const rtl = useDirection() === "rtl";

  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        anchor={anchor}
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className="isolate z-50"
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            "bg-foreground text-background data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in-0 data-[state=delayed-open]:zoom-in-95 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 z-50 inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-[var(--radius-surface,var(--radius-lg))] px-3 py-1.5 text-xs has-data-[slot=kbd]:pr-1.5 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm",
            rtl
              ? "data-[side=inline-end]:slide-in-from-right-2 data-[side=inline-start]:slide-in-from-left-2"
              : "data-[side=inline-end]:slide-in-from-left-2 data-[side=inline-start]:slide-in-from-right-2",
            className,
          )}
          {...props}
        >
          {children}
          <TooltipPrimitive.Arrow
            data-slot="tooltip-arrow"
            className={cn(
              "bg-foreground fill-foreground z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-[2px] data-[side=bottom]:top-1 data-[side=inline-end]:top-1/2! data-[side=inline-end]:-translate-y-1/2 data-[side=inline-start]:top-1/2! data-[side=inline-start]:-translate-y-1/2 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5",
              rtl
                ? "data-[side=inline-end]:-right-1 data-[side=inline-start]:-left-1"
                : "data-[side=inline-end]:-left-1 data-[side=inline-start]:-right-1",
            )}
          />
        </TooltipPrimitive.Popup>
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  );
}

function SimpleTooltip({ content, children, width, className, side = "top" }: { content?: ReactNode; children?: ReactNode; width?: CSSProperties["width"]; className?: string; side?: TooltipPrimitive.Positioner.Props["side"] }) {
  const trigger = children ?? <Button variant="ghost" size="icon-xs" aria-label="查看说明"><CircleHelpIcon aria-hidden="true" /></Button>;
  if (content == null || content === false || content === "") return <>{trigger}</>;
  const directTrigger = isValidElement<{ disabled?: boolean; href?: string }>(trigger) && !trigger.props.disabled && (trigger.type === Button || (typeof trigger.type === "string" && ["button", "input", "select", "textarea", "summary"].includes(trigger.type)) || (trigger.type === "a" && Boolean(trigger.props.href)));
  return <TooltipProvider><Tooltip>
    {directTrigger
      ? <TooltipTrigger render={trigger} className={className} />
      : <TooltipTrigger render={<span tabIndex={0} />} className={className}>{trigger}</TooltipTrigger>}
    <TooltipContent side={side} style={width ? { width, maxWidth: "min(100vw - 2rem, var(--available-width))" } : undefined}>{content}</TooltipContent>
  </Tooltip></TooltipProvider>;
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider, SimpleTooltip };
