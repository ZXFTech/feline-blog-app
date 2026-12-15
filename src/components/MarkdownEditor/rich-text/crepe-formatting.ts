import type { CrepeBuilder } from "@milkdown/crepe/builder";
import { listItem } from "@milkdown/crepe/feature/list-item";
import { table } from "@milkdown/crepe/feature/table";
import { topBar } from "@milkdown/crepe/feature/top-bar";
import "@milkdown/crepe/theme/common/list-item.css";
import "@milkdown/crepe/theme/common/table.css";
import "@milkdown/crepe/theme/common/top-bar.css";
import { observeCrepeFormattingLayout } from "./crepe-formatting-layout";

const buttonLabels: Readonly<Record<string, string>> = {
  bold: "加粗",
  italic: "斜体",
  strikethrough: "删除线",
  code: "行内代码",
  "bullet-list": "无序列表",
  "ordered-list": "有序列表",
  "task-list": "任务列表",
  table: "插入表格",
  "code-block": "代码块",
  quote: "引用",
  hr: "分割线",
};

const selectors = {
  toolbar: ".milkdown-top-bar",
  heading: ".top-bar-heading-button",
  dropdown: ".top-bar-heading-dropdown",
  option: ".top-bar-heading-option",
};

function toolbarButton(target: EventTarget | null) {
  return target instanceof Element
    ? target.closest<HTMLButtonElement>(`${selectors.toolbar} button`)
    : null;
}

export function addCrepeFormatting(
  editor: CrepeBuilder,
  mount: HTMLElement,
  showTooltip: (button: HTMLButtonElement | null) => void
): () => void {
  editor
    .addFeature(listItem)
    .addFeature(table)
    .addFeature(topBar, {
      headingOptions: [
        { level: null, label: "正文" },
        ...[1, 2, 3, 4, 5, 6].map((level) => ({ level, label: `标题 ${level}` })),
      ],
      buildTopBar(builder) {
        const { group } = builder.getGroup("insert");
        group.items = group.items.filter((item) => item.key !== "link");
        for (const { items } of builder.build()) {
          for (const item of items) {
            if (buttonLabels[item.key])
              item.icon = item.icon.replace("<svg", `<svg data-crepe-format="${item.key}"`);
          }
        }
      },
    });

  let toolbar: HTMLElement | null = null;
  let disconnectLayout: (() => void) | undefined;
  const labelButtons = () => {
    const current = mount.querySelector<HTMLElement>(selectors.toolbar);
    if (current !== toolbar) {
      disconnectLayout?.();
      toolbar = current;
      disconnectLayout = current ? observeCrepeFormattingLayout(current) : undefined;
      showTooltip(null);
    }
    if (!toolbar) return;
    toolbar.setAttribute("role", "toolbar");
    toolbar.setAttribute("aria-label", "格式工具栏");
    const heading = toolbar.querySelector<HTMLButtonElement>(selectors.heading);
    if (heading) {
      heading.setAttribute("aria-label", "段落样式");
      heading.setAttribute("aria-expanded", String(!!toolbar.querySelector(selectors.dropdown)));
    }
    for (const marker of toolbar.querySelectorAll<SVGElement>("[data-crepe-format]")) {
      const button = marker.closest("button");
      const name = buttonLabels[marker.dataset.crepeFormat ?? ""];
      if (!button || !name) continue;
      button.setAttribute("aria-label", name);
      if (!marker.matches('[data-crepe-format="table"], [data-crepe-format="hr"]')) {
        button.setAttribute("aria-pressed", String(button.classList.contains("active")));
      }
    }
  };
  const observer = new MutationObserver(labelButtons);
  observer.observe(mount, { childList: true, subtree: true, attributeFilter: ["class"] });

  let tooltipTimer: number | undefined;
  const hideTooltip = () => {
    window.clearTimeout(tooltipTimer);
    showTooltip(null);
  };
  const displayTooltip = (button: HTMLButtonElement) => {
    if (button.isConnected && !mount.querySelector(selectors.dropdown)) showTooltip(button);
  };
  const onPointerOver = (event: PointerEvent) => {
    const button = toolbarButton(event.target);
    if (
      event.pointerType === "touch" ||
      !button?.hasAttribute("aria-label") ||
      (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))
    )
      return;
    hideTooltip();
    tooltipTimer = window.setTimeout(() => displayTooltip(button), 350);
  };
  const onPointerOut = (event: PointerEvent) => {
    const button = toolbarButton(event.target);
    if (button && !(event.relatedTarget instanceof Node && button.contains(event.relatedTarget)))
      hideTooltip();
  };
  const onPointerDown = (event: PointerEvent) => {
    const button = toolbarButton(event.target);
    if (!button) return;
    // The stock selector cancels pointerdown. Focus it explicitly so Escape reaches this editor.
    if (button.matches(selectors.heading)) button.focus({ preventScroll: true });
    hideTooltip();
  };
  const onFocusIn = (event: FocusEvent) => {
    const button = toolbarButton(event.target);
    if (button?.matches(":focus-visible[aria-label]")) displayTooltip(button);
  };

  // Crepe's TopBar handles pointerdown to keep the ProseMirror selection.
  const run = (button: Element) =>
    button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
  const onKeyboardClick = (event: MouseEvent) => {
    if (event.detail !== 0) return;
    const button = toolbarButton(event.target);
    if (!button) return;
    event.preventDefault();
    run(button);
    if (button.matches(selectors.option))
      mount.querySelector<HTMLButtonElement>(selectors.heading)?.focus();
  };
  const onEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    hideTooltip();
    if (!mount.querySelector(selectors.dropdown)) return;
    const button = mount.querySelector<HTMLButtonElement>(selectors.heading);
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    run(button);
    button.focus();
  };
  mount.addEventListener("pointerover", onPointerOver);
  mount.addEventListener("pointerout", onPointerOut);
  mount.addEventListener("pointerdown", onPointerDown, true);
  mount.addEventListener("focusin", onFocusIn);
  mount.addEventListener("focusout", hideTooltip);
  mount.addEventListener("click", onKeyboardClick);
  mount.addEventListener("keydown", onEscape);
  return () => {
    observer.disconnect();
    disconnectLayout?.();
    hideTooltip();
    mount.removeEventListener("pointerover", onPointerOver);
    mount.removeEventListener("pointerout", onPointerOut);
    mount.removeEventListener("pointerdown", onPointerDown, true);
    mount.removeEventListener("focusin", onFocusIn);
    mount.removeEventListener("focusout", hideTooltip);
    mount.removeEventListener("click", onKeyboardClick);
    mount.removeEventListener("keydown", onEscape);
  };
}
