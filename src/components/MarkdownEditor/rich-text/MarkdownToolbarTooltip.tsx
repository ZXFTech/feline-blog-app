import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export type MarkdownRichTextEditorTooltipProps = {
  anchor: HTMLButtonElement;
  id: string;
  label: string;
  onDismiss: () => void;
};

export function MarkdownToolbarTooltip({ anchor, id, label }: MarkdownRichTextEditorTooltipProps) {
  const tooltip = useRef<HTMLSpanElement>(null);
  const { body, defaultView: viewport } = anchor.ownerDocument;

  useLayoutEffect(() => {
    const element = tooltip.current;
    if (!element || !viewport) return;

    const styles = viewport.getComputedStyle(anchor);
    element.style.setProperty(
      "--markdown-tooltip-background",
      styles.getPropertyValue("--crepe-color-surface")
    );
    element.style.setProperty(
      "--markdown-tooltip-foreground",
      styles.getPropertyValue("--crepe-color-on-surface")
    );
    element.style.setProperty(
      "--markdown-tooltip-shadow",
      styles.getPropertyValue("--crepe-shadow-1")
    );
    const position = () => {
      const gap = 4;
      const button = anchor.getBoundingClientRect();
      const { width, height } = element.getBoundingClientRect();
      const center = button.left + (button.width - width) / 2;
      element.style.left = `${Math.max(gap, Math.min(center, viewport.innerWidth - width - gap))}px`;
      element.style.top = `${
        button.bottom + height + gap <= viewport.innerHeight
          ? button.bottom + gap
          : Math.max(gap, button.top - height - gap)
      }px`;
    };
    position();
    viewport.addEventListener("resize", position);
    viewport.addEventListener("scroll", position, true);
    return () => {
      viewport.removeEventListener("resize", position);
      viewport.removeEventListener("scroll", position, true);
    };
  }, [anchor, label, viewport]);

  return createPortal(
    <span ref={tooltip} id={id} className="markdown-toolbar-tooltip" role="tooltip">
      {label}
    </span>,
    body
  );
}
