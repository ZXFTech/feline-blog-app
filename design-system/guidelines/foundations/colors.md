# 语义颜色与主题

适用于页面、共享组件和浮层。

## COLORS-1 语义用途

背景、正文、卡片、浮层使用 `--background`、`--foreground`、`--card`、`--popover` 及对应前景变量。主次操作与辅助内容沿用 `--primary`、`--secondary`、`--muted`，焦点沿用 `--ring`。

成功、信息、警告、错误使用固定的 `--status-*` 及对应前景变量。危险操作、日历交互、语法高亮分别使用专用变量。可复用颜色集中维护，避免业务组件硬编码。新增值按需要接入 Tailwind 映射。 [语义映射](../../../src/design-system/feline/tailwind.css)

## COLORS-2 继承与覆盖

Light 提供基础主题值。Dark、Sugar、Warm 在品牌层覆盖同名变量。旧配色在局部预览内重置同值声明的行为继续保留。保留 `var()`、`calc()`、`color-mix()` 和对应求值作用域。双阴影使用 `--neu-light`、`--neu-dark` 及 `--shadow-neu-*`。

[基础值](../../../src/design-system/feline/base.css) · [配色差异](../../../src/themes/feline/globals.css) · [全局入口](../../../src/app/globals.css)

## COLORS-3 根主题与 Portal

`data-design-theme` 表示品牌，`data-theme` 与 `color-scheme` 表示明暗，`data-theme-preset` 表示色板。根元素应用当前配色，挂载在 body 下的 Portal 继承根主题。Album 的显式局部预览带有 `data-theme-preview`，配色在预览节点应用。

验证根主题、局部预览、Portal 和切换后的计算样式。 [主题切换](../../../src/components/theme-provider.tsx) · [Album 预览](../../../src/app/album/_components/AlbumShowcase.tsx)
