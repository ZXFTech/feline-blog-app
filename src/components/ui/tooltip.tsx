"use client";

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { useId, useState, type ReactElement, type ReactNode } from "react";

export function Tooltip({
  children,
  content,
  disabled,
}: {
  children: ReactElement;
  content: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <TooltipPrimitive.Root open={open} onOpenChange={setOpen} disabled={disabled}>
      <TooltipPrimitive.Trigger
        render={children}
        aria-describedby={open && !disabled ? id : undefined}
      />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner side="bottom" sideOffset={4} className="z-[1001]">
          <TooltipPrimitive.Popup
            id={id}
            role="tooltip"
            className="max-w-xs rounded-md bg-popover px-2 py-1 text-sm text-popover-foreground shadow-md"
          >
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
