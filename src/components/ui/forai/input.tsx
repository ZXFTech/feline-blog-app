"use client";

// Adapted from shadcn/ui's Base UI Input and Nova recipe (MIT).
// See THIRD_PARTY_NOTICES.md for source attribution and license.
import { Input as InputPrimitive } from "@base-ui/react/input";
import { useEffect, useState, type CSSProperties } from "react";

import { Tooltip, TooltipContent } from "@/components/ui/forai/tooltip";
import { cn } from "@/lib/utils";

const numberWidthModes = ["auto", "compact", "normal", "wide", "fill"] as const;
const actionInputTypes = ["button", "checkbox", "color", "file", "image", "radio", "reset", "submit"];
type NumberInputWidth = (typeof numberWidthModes)[number];

type NumberInputSizing = {
  /** Expected characters, including any sign and decimal separator. */
  digits?: number;
  /** Decimal places to reserve for sizing. Use step for native validation. */
  precision?: number;
  /** Preferred minimum in pixels or as a CSS length/percentage. Can shrink to fit. */
  minWidth?: number | string;
  /** Maximum in pixels or as a CSS length/percentage, bounded by the container. */
  maxWidth?: number | string;
};

type InputProps = Omit<InputPrimitive.Props, "className"> & NumberInputSizing & {
  className?: string;
};

const presetDigits = { compact: 3, normal: 6, wide: 12 } as const;
const maxDigits = 24;

function parseDecimal(value: InputProps["min"]) {
  if (value == null) return;
  if (typeof value === "string" && !/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function getNumberBounds(min: InputProps["min"], max: InputProps["max"]) {
  const lower = parseDecimal(min);
  const upper = parseDecimal(max);
  return lower != null && upper != null && lower > upper
    ? { lower: undefined, upper: undefined }
    : { lower, upper };
}

function decimalPlaces(value: number | undefined) {
  const [mantissa, exponent = "0"] = String(value ?? 0).split("e");
  return Math.max(0, (mantissa.split(".")[1]?.length ?? 0) - Number(exponent));
}

function getNumberCapacity(
  mode: Exclude<NumberInputWidth, "fill">,
  { digits, precision, min, max, step }: NumberInputSizing & Pick<InputProps, "min" | "max" | "step">,
) {
  if (digits != null && Number.isFinite(digits) && digits > 0) {
    return Math.min(maxDigits, Math.ceil(digits));
  }
  if (mode !== "auto") return presetDigits[mode];

  const { lower, upper } = getNumberBounds(min, max);

  const magnitude = Math.max(Math.abs(lower ?? 0), Math.abs(upper ?? 0));
  // Large finite values use exponential notation in JavaScript. Cap their layout contribution.
  const integerDigits = magnitude >= 1e21 ? maxDigits : String(Math.trunc(magnitude)).length;
  const integerCapacity = Math.max(integerDigits, lower == null || upper == null ? 6 : 1);
  const fraction = precision != null && Number.isFinite(precision) && precision >= 0
    ? Math.ceil(precision)
    : Math.max(decimalPlaces(lower), decimalPlaces(upper), decimalPlaces(parseDecimal(step)));
  const sign = lower == null || lower < 0 ? 1 : 0;
  return Math.min(maxDigits, integerCapacity + sign + (fraction > 0 ? 1 + fraction : 0));
}

function numberInputLength(value: NumberInputSizing["minWidth"]) {
  if (typeof value === "string") return value.trim() || undefined;
  return value != null && Number.isFinite(value) && value >= 0 ? `${value}px` : undefined;
}

function numberInputContentWidth(capacity: number) {
  return `${capacity}ch`;
}

function correctNumberRange(input: HTMLInputElement) {
  const value = input.valueAsNumber;
  if (input.readOnly || !Number.isFinite(value)) return;

  const { lower, upper } = getNumberBounds(input.min, input.max);
  const corrected = lower != null && value < lower ? input.min
    : upper != null && value > upper ? input.max
    : undefined;
  if (corrected === undefined) return;

  const view = input.ownerDocument.defaultView;
  if (!view) return;
  const setValue = Object.getOwnPropertyDescriptor(view.HTMLInputElement.prototype, "value")?.set;
  if (!setValue) return;
  // Use the native setter so React observes the correction through its normal change event.
  setValue.call(input, corrected);
  input.dispatchEvent(new view.Event("input", { bubbles: true }));

  if (lower != null && upper != null) return `输入范围：${input.min} - ${input.max}`;
  return lower != null ? `输入范围：≥ ${input.min}` : `输入范围：≤ ${input.max}`;
}

function Input({
  className, type = "text", width, digits, precision, minWidth, maxWidth, style, onBlur, onKeyDown, ...props
}: InputProps) {
  const [correction, setCorrection] = useState<{ anchor: HTMLInputElement; message: string } | null>(null);

  useEffect(() => {
    if (!correction) return;
    const timeout = setTimeout(() => setCorrection(null), 3000);
    return () => clearTimeout(timeout);
  }, [correction]);

  function commitNumber(anchor: HTMLInputElement) {
    const message = correctNumberRange(anchor);
    if (message) setCorrection({ anchor, message });
  }

  const isNumber = type === "number";
  const mode = isNumber ? numberWidthModes.find((option) => option === width) : undefined;
  const minimum = isNumber ? numberInputLength(minWidth) : undefined;
  const maximum = isNumber ? numberInputLength(maxWidth) : undefined;
  const capacity = isNumber && mode !== "fill"
    ? getNumberCapacity(mode ?? "auto", { digits, precision, min: props.min, max: props.max, step: props.step })
    : undefined;
  // Existing horizontal padding, two borders, and space for the browser's native stepper.
  const idealWidth = capacity == null ? undefined
    : `calc(${numberInputContentWidth(capacity)} + var(--spacing, 0.25rem) * 5 + 1.25rem + 2px)`;
  const numberStyle = {
    "--number-input-width": idealWidth && minimum ? `max(${idealWidth}, ${minimum})` : idealWidth,
    "--number-input-max-width": maximum ? `min(100%, ${maximum})` : "100%",
  } as CSSProperties;
  const resolvedStyle = !isNumber ? style
    : typeof style === "function" ? (state: InputPrimitive.State) => ({ ...numberStyle, ...style(state) })
    : { ...numberStyle, ...style };

  const control = (
    <InputPrimitive
      type={type}
      data-slot="input"
      width={mode ? undefined : width}
      style={resolvedStyle}
      onBlur={isNumber ? (event) => {
        commitNumber(event.currentTarget);
        onBlur?.(event);
      } : onBlur}
      onKeyDown={isNumber ? (event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing && !event.defaultPrevented) {
          commitNumber(event.currentTarget);
        }
        onKeyDown?.(event);
      } : onKeyDown}
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none transition-colors file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 motion-reduce:transition-none",
        actionInputTypes.includes(type) && "cursor-pointer aria-disabled:cursor-not-allowed file:[cursor:inherit]",
        type === "date" && "[&::-webkit-calendar-picker-indicator]:cursor-pointer read-only:[&::-webkit-calendar-picker-indicator]:cursor-default disabled:[&::-webkit-calendar-picker-indicator]:cursor-not-allowed",
        isNumber && "box-border max-w-(--number-input-max-width) tabular-nums",
        isNumber && "[&:not(:hover):not(:focus)::-webkit-inner-spin-button]:hidden [&:not(:hover):not(:focus)::-webkit-outer-spin-button]:hidden",
        idealWidth && "w-(--number-input-width)",
        className,
      )}
      {...props}
    />
  );

  if (!isNumber) return control;

  return (
    <>
      {control}
      <span role="status" className="sr-only">{correction?.message}</span>
      {correction && (
        <Tooltip open onOpenChange={(open, details) => {
          if (!open && details.reason === "escape-key") setCorrection(null);
        }}>
          <TooltipContent anchor={correction.anchor} role="tooltip">{correction.message}</TooltipContent>
        </Tooltip>
      )}
    </>
  );
}

export { Input, numberInputContentWidth, numberInputLength, type InputProps, type NumberInputWidth };
