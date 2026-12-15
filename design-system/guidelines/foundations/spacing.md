# 间距与密度

## SPACE-1 布局间距

父布局负责相邻面板的 gap，容器负责 padding 和直属子项 gap。用 flex 或 grid 表达结构并复用已有间距值。滚动子项使用扣除 padding 和 gap 后的剩余高度。

## SPACE-2 局部面板密度

页面父容器、分区、面板和滚动容器默认使用 `--spacing-panel-inset-default`，给子组件阴影保留空间。普通容器显式使用相同 token，按 [COMP-4](../components/index.md#comp-4-容器选型) 选定的 `NeuPanel` 使用对应密度。密集列表与工具栏适用 compact，大型独立区域适用 comfortable。零内边距或其他密度在调用处表达。

| 密度        | 容器内边距                          | 直属子项间距                      |
| ----------- | ----------------------------------- | --------------------------------- |
| compact     | `--spacing-panel-inset-compact`     | `--spacing-panel-gap-compact`     |
| default     | `--spacing-panel-inset-default`     | `--spacing-panel-gap-default`     |
| comfortable | `--spacing-panel-inset-comfortable` | `--spacing-panel-gap-comfortable` |

检查三档面板的计算间距、滚动和裁剪边界。 [间距源码](../../../src/design-system/feline/tailwind.css) · [NeuPanel 变体](../../../src/components/ui/neu-panel.tsx)
