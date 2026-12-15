"use client";

import { useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function measureTableOverflow(viewport: HTMLElement, probe: HTMLElement, zoom = viewport.currentCSSZoom || 1) {
  const contentWidth = probe.getBoundingClientRect().width / zoom;
  const devicePixel = 1 / (zoom * (viewport.ownerDocument.defaultView?.devicePixelRatio || 1));
  const table = viewport.querySelector("table");
  const tableWidth = (table?.getBoundingClientRect().width ?? 0) / zoom;
  const scrollOverflow = viewport.scrollWidth - viewport.clientWidth;
  const tableOverflow = table ? table.scrollWidth - table.clientWidth : 0;
  return {
    contentWidth,
    devicePixel,
    overflowing: contentWidth > 0 && (
      tableWidth - contentWidth > devicePixel ||
      Math.max(scrollOverflow, tableOverflow) > Math.ceil(devicePixel)
    ),
  };
}

type TableViewportProps = ComponentProps<"div"> & {
  overflowing?: boolean;
  focusable?: boolean;
};

export function TableViewport({ children, className, overflowing, focusable, ref, ...props }: TableViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const [measuredOverflow, setMeasuredOverflow] = useState<boolean>();
  const controlled = overflowing !== undefined;
  const canScroll = overflowing ?? measuredOverflow;
  useImperativeHandle(ref, () => viewportRef.current!, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const probe = probeRef.current;
    if (controlled || !viewport || !probe) return;
    let frame: number | null = null;
    let table: HTMLTableElement | null = null;

    function schedule() {
      if (frame === null) frame = requestAnimationFrame(measure);
    }

    const resize = new ResizeObserver(schedule);
    function measure() {
      frame = null;
      if (!viewport || !probe) return;
      const currentTable = viewport.querySelector("table");
      if (currentTable !== table) {
        if (table) resize.unobserve(table);
        table = currentTable;
        if (table) resize.observe(table);
      }
      setMeasuredOverflow(measureTableOverflow(viewport, probe).overflowing);
    }
    const content = new MutationObserver(schedule);
    content.observe(viewport, {
      childList: true, characterData: true, subtree: true,
      attributes: true, attributeFilter: ["class", "style", "hidden"],
    });
    resize.observe(viewport);
    const observeDevicePixels = typeof ResizeObserverEntry !== "undefined" &&
      "devicePixelContentBoxSize" in ResizeObserverEntry.prototype;
    resize.observe(probe, observeDevicePixels ? { box: "device-pixel-content-box" } : undefined);
    measure();
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      resize.disconnect();
      content.disconnect();
    };
  }, [controlled]);

  return (
    <div
      ref={viewportRef}
      role="region"
      aria-label="表格滚动区域"
      data-slot="table-container"
      tabIndex={canScroll || focusable ? 0 : undefined}
      className={cn(
        "@container/table relative w-full min-w-0 max-w-full overscroll-x-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        canScroll === false ? "overflow-x-clip" : "overflow-x-auto",
        className,
      )}
      {...props}
    >
      {!controlled && <div ref={probeRef} aria-hidden="true" className="h-0 w-full" />}
      {children}
    </div>
  );
}
