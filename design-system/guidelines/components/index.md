# 组件规范

## COMP-1 共享组件

优先复用 `NeuSurface`、`NeuPanel`、`Button`、`Input`、`ProgressBar`、`Content`、已有图标、`cn` 和主题变量。卡片与按钮统一从共享组件组合。当前主要操作获得主色强调。界面图标沿用现有图标集合，禁用表情符号作为控件图标。

## COMP-2 拟物表面

稳定面板与主要控件可用凸起表面，内嵌值和进度使用凹陷表面，密集历史行使用较平的处理。`NeuSurface` 提供视觉层级，承担内容容器时显式应用间距或说明例外。已有 `NeuSurface` 按确认范围逐处迁移为 `NeuPanel`，每处保持布局和行为。

## COMP-3 对话框

Dialog、AlertDialog 和受控 Modal 共用黑色 10% 遮罩，以及受支持时的 `xs` 背景模糊。展示型 Dialog 使用 `variant="display"`，表单 Dialog 默认 `variant="form"`，需明确确认的动作使用 AlertDialog。其他表面处理在调用处显式选择。

检查焦点、关闭方式、弹窗表面与遮罩。 [视觉表面](../../../src/components/ui/neu-surface.tsx) · [间距容器](../../../src/components/ui/neu-panel.tsx) · [遮罩源码](../../../src/lib/dialog-backdrop.ts)
