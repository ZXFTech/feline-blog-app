# 组件规范

## COMP-1 共享组件

优先复用 `NeuSurface`、`Button`、`Input`、`ProgressBar`、`Content`、已有图标、`cn` 和主题变量。卡片与按钮统一从共享组件组合。当前主要操作获得主色强调。界面图标沿用现有图标集合，禁用表情符号作为控件图标。

## COMP-2 拟物表面

稳定面板与主要控件可用凸起表面，内嵌值和进度使用凹陷表面，密集历史行使用较平的处理。`NeuSurface` 提供视觉层级，承担内容容器时显式应用间距或说明例外。

## COMP-3 对话框

Dialog、AlertDialog 和受控 Modal 共用黑色 10% 遮罩，以及受支持时的 `xs` 背景模糊。展示型 Dialog 使用 `variant="display"`，表单 Dialog 默认 `variant="form"`，需明确确认的动作使用 AlertDialog。其他表面处理在调用处显式选择。

检查焦点、关闭方式、弹窗表面与遮罩。 [视觉表面](../../../src/components/ui/neu-surface.tsx) · [间距容器](../../../src/components/ui/neu-panel.tsx) · [遮罩源码](../../../src/lib/dialog-backdrop.ts)

## COMP-4 容器选型

页面布局、内容分区、列表和状态区默认使用语义容器，由布局和间距 token 组织内容。`NeuPanel` 只用于需求或适用项目规格明确指定的位置，以及所复用的项目或 ForAI 组件自身内置的面板。复用组件时保留该组件的表面实现，外围沿用普通布局容器。 [布局规范](../layout/index.md) · [间距规范](../foundations/spacing.md)
