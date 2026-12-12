# RoboPaper Liquid Glass v5 视觉精修汇报

> 本任务只做视觉精修，不改产品逻辑、路由、数据结构。**未提交、未推送、未部署。**

## 1. P0：Light Mode 下 Overview 标题不可见

### 根因

不是文字颜色、透明度、字体或字号问题，而是绘制层级问题：

- `.app-background` 是 `position: fixed` 且 `z-index: 0`，作为定位元素会绘制在**静态、z-index:auto** 的页面内容之上。
- Light 模式下 `.v1-page-heading` 是静态元素，因此标题和副标题被整张不透明照片盖住；计算样式仍是 `color: rgb(41, 45, 48)`、`opacity: 1`、`visibility: visible`。
- Dark 模式此前已有 `.dark .v1-page-heading { position: relative; isolation: isolate; }`，所以 Dark 下标题可见。这是问题只在 Light 暴露的原因。

修复前对标题区域做像素统计：`max channel < 110` 的深色像素为 **0**；修复后同一区域为 **1085**，OCR 在 `x=0.247 y=0.935` 读到 `Overview`。

### 修复

只给 `.v1-workspace` 建立栈上下文：

```css
.v1-workspace {
  position: relative;
  z-index: 1;
  /* 其余布局声明保持原样 */
}
```

没有改标题的文本、字体、字号、位置、颜色，也没有加遮罩/伪元素。标题和副标题计算色仍是 `rgb(41,45,48)` / `rgb(82,89,93)`；1440 下标题框仍是 `[356,28,1052,77]`。

| 对比 | 修复前 | 修复后 |
| --- | --- | --- |
| Light 标题区域深色像素 | 0 | 1085 |
| Light 标题 OCR | 无 | `Overview`，`x=0.247 y=0.935` |
| Dark 标题 | 正常 | 正常 |
| 标题几何 | `[356,28,1052,77]` | `[356,28,1052,77]` |

对比图：[compare-heading-light.png](compare-heading-light.png) · [compare-overview-light-1440.png](compare-overview-light-1440.png)

## 2. 改动范围

只改了现有组件，没有新增 UI 组件、没有替换组件、没有引入依赖。

| 文件 | 类型 | 说明 |
| --- | --- | --- |
| `src/styles/v1.css` | 修改 | 仅 `.v1-workspace` 加 `position:relative; z-index:1` |
| `src/styles/liquid-glass-v5.css` | 新增 | 精修层，全部使用现有类名、`data-slot`、`data-*` 状态 |
| `src/main.tsx` | 修改 | 最后导入新样式层 |
| `tests/design.spec.ts` | 修改 | 增加 P0 标题层级/可见性回归 |
| `tests/design-glass-v5.spec.ts` | 新增 | 材质、几何、reduced-motion/reduced-transparency 回归 |
| `tests/home-navigation.spec.ts` | 修改（测试） | 去掉该用例重复注册的两套 GitHub mock，避免全量并发时命中旧 fixture；不涉及产品逻辑 |
| `docs/qa/v5/` | 新增 | 前后截图、对比图、本报告 |

### 材质变量策略

没有新增品牌色/背景色 token。新层复用现有的 `--v1-glass-strong`、`--v1-glass-solid`、`--v1-edge`、`--v1-edge-hover`、`--v1-sidebar-glass`、`--v1-accent-soft` 等语义变量；只新增局部材质表达式，不改全局主题。

## 3. 材质与状态

### 3.1 Sidebar 外壳

保持 **292px 展开 / 84px 收起**、`26px` 内边距和固定位置；只增强外壳材质，不给每个导航项加玻璃卡片。

- 光感：顶部左侧径向高光 + 146° 斜向反光 + 左右侧向厚度光。
- 边缘：顶部 1px 镜面线、mask 渐变 rim、内外双 1px inset；Light/Dark 分别调白边强度。
- 阴影：外层暖色环境阴影 + 底部暗线；hover 时只增强边缘和阴影，不位移、不缩放外壳。
- 模糊：Light `blur(24px) saturate(176%) brightness(1.01)`；Dark `blur(24px) saturate(156%) brightness(.99)`；保留原有 `.58/.56` 底色透明度。
- 文字：导航主色透明度从 76% 提到 92%，小标签用 82% 主文字 + 18% 次文字混合；暗色仍用 `--v1-text-secondary`。字号、字重、字体未改。
- 激活项：只在现有 active 背景上增加局部 inset 高光和轻微暖阴影；没有全宽 backdrop-filter，没有每项玻璃卡片。

Sidebar 前后：[Light](compare-sidebar-light.png) · [Dark](compare-sidebar-dark.png)

### 3.2 Reader 浮层

- `.v1-pdf-toolbar`：半透明底 + 顶部高光 + 底部内阴影，`blur(14px) saturate(158%)`；尺寸保持 `673×55`，位置 `[389,93]`。
- `.v1-reader-top-actions`：30px 高的现有操作条变为局部玻璃 dock，`blur(14px) saturate(165%)`；**外框仍为 244×30，位置 `[1132,52]` 完全没变**（未加 padding）。
- `.v1-context-panel`：在原有 `blur(24px)` 面板上加径向高光、斜向反光、1px inset rim；`301×746` 保持不变，`data-flat` 原本关闭的伪元素只在该面板恢复。
- `.v1-tool-button`：hover 只加 1px 边和内高光，active `scale(.94)`；无持久动画。
- `.reader-view-switch`：只改现有 track/knob 材质和 240ms knob 位移，仍为 `120×28`、knob `57×22`；开启态用现有 accent-soft。

Reader 前后：[整页 Light](compare-reader-light-1440.png) · [整页 Dark](compare-reader-dark-1440.png) · [PDF toolbar Light](compare-reader-toolbar-light.png) · [PDF toolbar Dark](compare-reader-toolbar-dark.png) · [Paper Details](compare-paper-details-light.png) · [操作条](compare-reader-actions-light.png) · [ViewSwitch](compare-view-switch-light.png)

### 3.3 Dropdown / Popover / Select / Dialog

只使用现有 `data-slot`，没有改 DOM、定位、宽度、padding 或层级：

- Dropdown / Select / Popover：底色约 **Light 0.80 / Dark 0.82**，`blur(18px) saturate(168%)`，顶部内高光 + 细边 + 柔和环境阴影；条目 hover/selected 用 `--v1-accent-soft`；打开 190ms、关闭 150ms。
- Popover 内 `command-item` 同步 selected 高光，输入框底边改为 hairline。
- Dialog：约 **0.855** 半透明底，`blur(22px) saturate(162%)`，边框和顶部高光与菜单一致；没有改 Dialog 尺寸/结构。
- 选中/聚焦文字仍用现有 `--v1-text`，没有降低不透明度。

前后：[Dropdown Light](compare-dropdown-light.png) · [Dropdown Dark](compare-dropdown-dark.png) · [Popover（Library 过滤）](compare-popover-light.png) · [Select](compare-select-light.png) · [Dialog](compare-dialog-light.png)

### 3.4 Settings 现有控件

Settings 中没有 Slider，也没有独立 Toggle；实际存在的是 Select、Checkbox、主题按钮、普通按钮，以及 Reader 的 ViewSwitch。因此没有为了“凑组件”新增 Toggle/Slider。

- Select trigger：只作用于 **Settings 内**和 **Dialog 内**的现有 select，其它列表分页 select 不动；改为玻璃底、1px 边、内高光和轻微 hover。
- Checkbox：只作用于 **Settings 内**，不改 Library 表格选择框；未选中为玻璃底 + 可见描边，选中用现有 accent 和 3px accent-soft 外环。
- Settings 按钮：`default` 增加斜向高光、内底影和现有 accent 的柔光；`outline` 增加玻璃底和可见边；active 仅 `scale(.985)`。均不改高度/宽度。
- 主题按钮组：保留现有三段布局和选中逻辑，只统一高光/边缘语言。

前后：[主题按钮组](compare-theme-buttons-light.png) · [Checkbox](compare-checkbox-light.png) · [Select 菜单](compare-select-light.png)

### 3.5 交互与可访问性

- 所有新动效都是 **状态过渡**，没有 shimmer、pulse、无限循环动画。
- `prefers-reduced-motion: reduce` 下新增加速/位移过渡为 `none`；现有全局 reduced-motion 仍生效。
- `prefers-reduced-transparency: reduce` / `prefers-contrast: more` / `forced-colors` 下，Sidebar、菜单、Dialog、Reader 浮层回退到 `--v1-glass-solid` 并关闭 backdrop-filter；Sidebar 回退实测为 `rgba(18,21,24,.95)`。
- 无 WebGL/Canvas、无新依赖；未实现折射（见限制）。
- Hover 只在 `(hover:hover)` 下启用；键盘 focus-visible 沿用现有 ring。

## 4. 几何与可读性验证

### 几何未变（1440）

| 元素 | Before | After |
| --- | --- | --- |
| Sidebar | `[26,26,292,848]` | `[26,26,292,848]` |
| Workspace | `[356,0,1084,900]` | `[356,0,1084,900]` |
| Overview heading | `[356,28,1052,77]` | `[356,28,1052,77]` |
| Reader top actions | `[1132,52,244,30]` | `[1132,52,244,30]` |
| PDF toolbar | `[389,93,673,55]` | `[389,93,673,55]` |
| PDF panel | `[388,92,675,746]` | `[388,92,675,746]` |
| Paper Details | `[1075,92,301,746]` | `[1075,92,301,746]` |
| scrollWidth | 1440 | 1440 |

1920 下所有页面 `scrollWidth = 1920`，无横向溢出。

### 抽样对比度（WCAG）

| 区域 | Light | Dark |
| --- | --- | --- |
| Overview 标题 / 副标题 | 12.06 / 6.19 | 通过（浅字深底） |
| Sidebar 导航（最差照片背景样本） | 4.90 | 高对比 |
| Sidebar 小标签（最差样本） | 5.03 | 高对比 |
| Dropdown 文字 | 12.69 | 13.47 |
| Reader toolbar | 12.72 | 15.35 |
| Dialog | 10.87 | 16.47 |

## 5. 截图索引

全部截图在 `docs/qa/v5/`。页面截图均为 **1440×900** 和 **1920×1080**。

### 页面（After）

- Overview：[Light 1440](after-overview-light-1440.png) · [Dark 1440](after-overview-dark-1440.png) · [Light 1920](after-overview-light-1920.png) · [Dark 1920](after-overview-dark-1920.png)
- Library：[Light 1440](after-library-light-1440.png) · [Dark 1440](after-library-dark-1440.png) · [Light 1920](after-library-light-1920.png) · [Dark 1920](after-library-dark-1920.png)
- Reader：[Light 1440](after-reader-light-1440.png) · [Dark 1440](after-reader-dark-1440.png) · [Light 1920](after-reader-light-1920.png) · [Dark 1920](after-reader-dark-1920.png)
- Settings：[Light 1440](after-settings-light-1440.png) · [Dark 1440](after-settings-dark-1440.png) · [Light 1920](after-settings-light-1920.png) · [Dark 1920](after-settings-dark-1920.png)

### 页面（Before）

同目录 `before-*-1440.png` / `before-*-1920.png`；P0 使用 `before-overview-light-1440.png` 与 `before-heading-light.png`。

### 关键组件

- Sidebar：[Light](after-sidebar-light-1440.png) · [Dark](after-sidebar-dark-1440.png) · [Hover Light](after-sidebar-hover-light.png) · [Hover Dark](after-sidebar-hover-dark.png)
- Reader：[toolbar Light](after-reader-toolbar-light.png) · [toolbar Dark](after-reader-toolbar-dark.png) · [Paper Details](after-paper-details-light.png) · [top actions](after-reader-actions-light.png) · [ViewSwitch](after-view-switch-light.png) · [ViewSwitch On](after-view-switch-on-light.png)
- Dropdown：[Light](after-dropdown-light.png) · [Dark](after-dropdown-dark.png)
- Popover：[页面 Light](after-popover-page-light.png) · [页面 Dark](after-popover-page-dark.png) · [Dialog 内 Light](after-popover-light.png)
- Dialog：[Light](after-dialog-light.png) · [Dark](after-dialog-dark.png)
- Settings：[select](after-select-light.png) · [checkbox](after-checkbox-light.png) · [主题按钮](after-theme-buttons-light.png)

### 对比图

`compare-*.png` 均为左 Before / 右 After。已生成：heading、overview、reader、sidebar、reader-toolbar、paper-details、reader-actions、view-switch、dropdown、popover、dialog、select、checkbox、theme-buttons。

## 6. 测试

| 命令 | 结果 |
| --- | --- |
| `pnpm check` | 通过 |
| `pnpm lint` | 通过 |
| `pnpm test` | 4 个文件，27 tests 通过 |
| `pnpm build` | 通过（原 Web + new-web；new-web 的 lucide `"use client"` 提示为既有 warning） |
| `pnpm exec playwright test --config=playwright.design.config.ts --project=chromium` | 28 passed |
| `pnpm e2e` | **106 passed, 12 skipped** |

说明：全量 e2e 原本在 `home-navigation.spec.ts:115` 偶发失败；该用例先 `connectedPage()` 再 `mockGitHub(...)`，注册了两套 GitHub 路由 mock，并发下会命中旧 fixture（表格 8 行而不是 Inbox 的 1 行）。已把用例改为只注册一套场景 mock + `seedConnection`，单独、重复和全量均通过。该改动只在测试文件，不涉及产品逻辑。

## 7. 边界与未做

- **未改**背景图、品牌色、字体、Sidebar 宽度/位置、Overview 五模块布局、Reader/Library 逻辑、组件 DOM/尺寸/层级。
- **未加**全局 button/card/panel 覆盖；Settings 控件样式已收窄到 `main[data-page='settings']`，Checkbox/Select 不再影响 Library 表格和分页。
- **未给**列表项加 `backdrop-filter`；未使用整组件 `opacity`；未引入 WebGL/Canvas/大型依赖。
- **未实现折射**：当前没有满足“稳定、无大依赖”的跨浏览器折射方案，按约束跳过；用边缘高光、rim、内阴影和背景模糊表达玻璃厚度。
- 截图/OCR/像素统计/计算样式用于验证，未做真人视觉走查；Firefox 未纳入本次 e2e 矩阵（现有项目只跑 Chromium/WebKit）。
