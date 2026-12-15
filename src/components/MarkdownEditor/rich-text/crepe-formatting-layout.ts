export function observeCrepeFormattingLayout(toolbar: HTMLElement): () => void {
  const layout = () => {
    const row = toolbar.querySelector<HTMLElement>(".top-bar-inner");
    const width = row?.getBoundingClientRect().width;
    if (!row || !width) return;

    // Crepe renders a flat flex row. A zero-height divider can start the next
    // group on its own row while keeping the original Vue-owned buttons.
    let occupied = 0;
    let groupWidth = 0;
    let divider: HTMLElement | undefined;
    const breaks = new Map<HTMLElement, boolean>();
    const placeGroup = () => {
      if (!divider) {
        occupied = groupWidth;
        return;
      }
      const style = getComputedStyle(divider);
      const dividerWidth =
        parseFloat(style.minWidth) + parseFloat(style.marginLeft) + parseFloat(style.marginRight);
      const wrap = occupied + dividerWidth + groupWidth > width;
      breaks.set(divider, wrap);
      occupied = wrap ? groupWidth : occupied + dividerWidth + groupWidth;
    };

    for (const child of row.children) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.classList.contains("top-bar-divider")) {
        placeGroup();
        divider = child;
        groupWidth = 0;
      } else {
        const style = getComputedStyle(child);
        groupWidth +=
          child.getBoundingClientRect().width +
          parseFloat(style.marginLeft) +
          parseFloat(style.marginRight);
      }
    }
    placeGroup();
    for (const [separator, wrap] of breaks)
      separator.toggleAttribute("data-crepe-format-wrap", wrap);
  };

  let frame: number | undefined;
  const scheduleLayout = () => {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      layout();
    });
  };
  const resize = new ResizeObserver(scheduleLayout);
  resize.observe(toolbar);
  const content = new MutationObserver(scheduleLayout);
  content.observe(toolbar, { childList: true, characterData: true, subtree: true });
  layout();
  return () => {
    resize.disconnect();
    content.disconnect();
    if (frame !== undefined) cancelAnimationFrame(frame);
  };
}
