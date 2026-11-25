# 0020 · 设计规范与主题格式对齐

**Status**: In Progress
**Date**: 2026-11-24
**Scope**: [35. 设计规范与主题格式对齐](../scope/scope.md)

## Summary

按已确认方案在 feline-blog-app 内对齐 ForAI 的设计规范、主题 CSS 和主题属性。以迁移前的页面、组件和偏好行为为基线。

## Requirements

| ID | 验收标准 |
| --- | --- |
| AC-1 | 规范从统一索引进入，按基础、组件、布局和项目条款组织。现有 `design.md` 继续提供视觉方向、Build mandate 和源码链接。 |
| AC-2 | 根布局从现有全局入口加载 CSS。机械拆分后的编译规则、顺序与原版等价。最终采用 ForAI 的层顺序、基础主题与品牌差异结构。 |
| AC-3 | Light、Dark、Sugar、Warm 映射到 Feline 的主题属性。保持 Light 默认、既有 `donmiss-theme` 四个值、首屏恢复、切换状态、过渡和减少动态效果。 |
| AC-4 | 四套全局主题、Album 局部预览、Portal、桌面与窄屏的代表性组件状态、布局和计算样式与基线一致。 |

## Decision

使用 ForAI 的规则结构和主题职责，以本项目当前运行 CSS 及共享组件为取值依据。按独立的文档整理、CSS 搬移、选择器和层级迁移步骤验证。实现沿用项目的 Tailwind、React 和 Playwright。

## Feature design

| 对象 | 来源和约束 |
| --- | --- |
| 设计规范 | `design-system/guidelines/index.md` 指向 `foundations/`、`components/`、`layout/`、`project/`。沿用现有拟物表面、容器密度、滚动、弹窗及 Blog 条款。字体文案按运行源码校准。 |
| 全局 CSS | `src/app/globals.css` 为唯一入口。层顺序为 `theme, base, brand, components, utilities`。Tailwind 映射在 `src/design-system/feline/tailwind.css`，Light 默认值由 `src/themes/base/globals.css` 聚合，Dark、Sugar、Warm 差异在 `src/themes/feline/globals.css`。业务规则保持原有级联位置。 |
| 视觉值 | 来源是迁移前的 CSS 和共享组件。保留原变量名、取值、派生式、兼容别名及求值作用域。局部面板密度依然按 `NeuPanel` 实例选择。 |
| 主题标记 | `data-design-theme="feline"`。Light、Dark、Sugar、Warm 分别映射为 `light/default`、`dark/default`、`light/sugar`、`light/warm`，分别写入 `data-theme` 和 `data-theme-preset`。根和 Album 预览使用共享映射。 |
| 主题行为 | `donmiss-theme` 仍以原四值保存，默认 Light。首屏脚本恢复合法存档。切换继续应用 800ms 过渡和现行减少动态效果规则。Album 预览保留 `data-album-theme`，使用 `data-theme-preview` 限定主题 CSS。 |
| 选择器兼容 | Tailwind 变体保留原来的严格后代匹配和特异性。Portal 延续页面根的主题。Light 预览完整应用原有浅色声明，其余预览应用对应覆盖及原有继承。 |

## Build plan

- [x] 迁移规范入口和条款，核对源码与链接，覆盖 AC-1。
- [x] 原样拆出 CSS 块并比对编译结果，覆盖 AC-2。
- [x] 切换主题属性和级联层，更新现有测试消费方，覆盖 AC-2、AC-3。
- [x] 对比迁移前后的计算样式和截图，运行构建与相关回归，覆盖 AC-4。

## Consequences

面板密度属于局部组件规则。品牌选择器保留原配色在预览节点重新声明和求值的行为。Content 布局测试从应用加载编译后的 CSS，继续断言宽屏三轨尺寸及历史区独立滚动。

## Verification

- AC-1：核对规范入口、源码指针和相对链接。
- AC-2：以 `ce586ae` 为基线，机械拆分后的优化 CSS 逐字节一致。最终规则差异限定为主题层及四套配色选择器，以及生成的主题变体选择器。其余规则、声明和值顺序一致。
- AC-3：隔离浏览器执行新旧首屏脚本，覆盖四个存档值、空值、非法值和存储不可访问。生产构建的 Album 回归覆盖默认 Light、切换、刷新、重开、未水合首屏与减少动态效果。
- AC-4：四主题乘以三个视口的计算样式、布局和交互状态一致，12 张普通截图逐字节一致。浮层截图的最大单通道差异为 1/255，重复截取基线也出现同量级差异。真实 Album 的 Chromium 桌面与手机模拟验证覆盖 Markdown、编辑器、浮层、清单和 Content。
- 工程检查：ESLint、生产构建、数据库依赖边界通过。Vitest 1176 项通过，41 项按现有条件跳过。真实页面回归在 Chromium 桌面与手机模拟下合计 55 项通过、1 项跳过。在 WebKit 手机配置下，主题、布局、组件和清单键盘的重点回归合计 16 项通过、1 项跳过。
