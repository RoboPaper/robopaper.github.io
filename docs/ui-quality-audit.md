# RoboPaper 全站 UI 质量审计（基线）

- **审计对象**：`82527b7a55da8ae617513ebb61ce2e185a5bd50f`（`refactor(ui): replace glassmorphism with Linear-inspired minimal system`，2026-12-13）
- **审计日期**：2026-12-13
- **审计环境**：Chromium 1.65.1 / Playwright，`ROBOPAPER_BASE_URL=http://127.0.0.1:5173`
- **审计方式**：真实浏览器逐页截图 + DOM 几何测量 + 键盘/对比度/Shadow DOM 探针
- **代码改动**：本文件记录修复前基线；对应修复与验证见 `docs/ui-audit/final-report.md`。

> 结论先行：整体视觉语言已经明显收敛，语义色、圆角、焦点可见性、PDF 居中都比上一版稳定。但 **Reader 在 1280/1440 下仍有 3 个 P1**，分别涉及单栏 Tab 被裁切、Split 双栏 Tab/工具栏失效，以及自定义 PDF 工具栏与 EmbedPDF 原生工具栏重复。这三项会直接破坏“多论文阅读/对比”这一核心流程，建议在宣布改版完成前修复。

## 1. 范围、状态与证据

### 1.1 页面与状态

应用只有四条真实路由：`#/`、`#/library`、`#/reader[/id]`、`#/settings[/section]`。Collections 与 Tags 不是独立路由，而是 Library 的筛选状态；本次按真实交互进入并截图：

| 审计状态 | 进入方式 | 说明 |
|---|---|---|
| Overview | `#/` | 默认工作区 |
| Library | `#/library` | 表格视图 |
| Collections | Library 左侧 rail 点击 `Vision-Language-Action` | 筛选后的 Library |
| Tags | View 菜单显示 Tags 列，点击侧栏 `Language` | 筛选后的 Library，2 行结果 |
| Reader Single | `#/reader/demo-1`，两个 tab | 单 PDF 面板 + Paper details |
| Reader Split | 两个 tab，点击 Split，将第二个 tab 拖入右栏 | 双 PDF 面板 |
| Settings | `#/settings` | GitHub Connection |

每个状态覆盖：

- 主题：Light / Dark（`localStorage['rp:theme']`）
- 尺寸：1280×800、1440×900、1920×1080、2560×1440
- 截图：7 状态 × 2 主题 × 4 尺寸 = **56 张 viewport 截图**（非全页拼接）
- 截图目录：[`docs/ui-audit-screenshots/`](./ui-audit-screenshots/)
- 原始测量：[`metrics.json`](./ui-audit-screenshots/metrics.json)、[`light-tag-state.json`](./ui-audit-screenshots/light-tag-state.json)、[`dark-tag-state.json`](./ui-audit-screenshots/dark-tag-state.json)

### 1.2 Modern Web Guidance 流程

已按要求先执行 Search，再 Retrieve 实际指南，未跳过检索阶段。执行过的 Search 主题包括：semantic color tokens、dark mode contrast、typography hierarchy、responsive app layout、content overflow scroll、button touch target、icon button accessible name、keyboard focus visible、tooltip accessible、reduced motion、responsive data table、sidebar navigation、container queries、modal focus management、hover states。

实际 Retrieve 的指南包括：`css`、`color`、`dark-mode`、`typography`、`accessibility`、`responsive-design`、`responsive-table`、`form-factor-adaptation`、`single-line-overflow`、`toolbar`、`tooltip`、`motion`、`icons`、`dialog`、`tabs`、`navigation-drawer`、`card`、`performance`、`size-aware-styling`、`natural-interactions`、`respect-os-text-scale`。

对照重点：语义 token、深色模式适配、容器查询、单行溢出、工具栏语义/target size、焦点可见性、减少动态效果、表格区域可聚焦、tooltip 可访问性、OS 文本缩放。

### 1.3 测量方法与限制

- 几何数据来自 `getBoundingClientRect()`、`clientWidth/scrollWidth`、`getComputedStyle()`；PDF 页面尺寸从 `embedpdf-viewer` 的 Shadow DOM 内读取。
- 对比度使用 WCAG 2.x 相对亮度公式，颜色先做 alpha 合成；不是 APCA。报告中的 4.02:1 等数值仅用于 WCAG AA 判断。
- 键盘探针在 Overview 连续按 26 次 Tab，记录每次 `document.activeElement` 的 outline/box-shadow。
- 截图是固定视口截图，不包含滚动到页面底部的整页拼接；需要看首屏布局时以对应尺寸文件为准。

## 2. 通过项（先确认哪些没有问题）

这些结论同样来自实测，避免把“整体不错”写成空泛评价。

| 检查项 | 结果 | 证据 |
|---|---|---|
| Light/Dark 语义色整体 | **通过（1 处例外见 P2-01）** | Light 已测 Overview/Library/Settings/Reader 均 0 失败；Dark 同 4 页仅 Library 导航计数 badge 4.02:1 |
| 圆角系统 | **通过** | 主界面集中在 8px / 6px / 10px / full；卡片、panel、控件层级稳定 |
| 焦点可见性 | **通过** | 26 个连续 Tab stop 全部有 outline 或 box-shadow；skip link 有 2px 可见焦点环 |
| 图标按钮可访问名称 | **通过** | 主界面未发现无名称 icon button；Settings 4 个 input 都有 label 关联；“Remember this device” checkbox 有 aria-label |
| PDF 居中 | **通过** | 1440 单栏页面中心偏移 `-0.2px`；1280 Split 偏移 `0px` |
| Reader 页面/进度同步 | **通过** | 点击 Next 后页码 `1/5 → 2/5`，Paper details 同步 `2 / 5 pages`；Sync 文案仍准确显示本地待同步（20s debounce 设计） |
| 页面级横向溢出 | **基本通过（Reader Split 有 pane 内部裁切）** | 其余状态 `documentElement.scrollWidth === viewport width`；Split 的文档宽度也被 body 隐藏，但元素越界，见 P1-02 |
| 控制台错误 | **通过** | 截图流程 `pageerror` / console error 收集为空 |
| 表格区域可聚焦 | **通过** | `.v1-table-scroll` 有 `role="region"`、`aria-label`、`tabIndex=0` |
| 减少动态效果 | **部分通过** | keyframe 动画均被关闭；仍残留颜色/布局 transition，见 P3-04 |
| 性能基础 | **有限通过** | 改版后未发现 backdrop-filter/blur 重负载；截图流程无 console/page error。未做 Lighthouse/CWV 实验室测量；2560 PDF raster 过大见 P2-05 |

## 3. 问题总览

| 级别 | 数量 | 说明 |
|---|---:|---|
| P0 | 0 | 未发现数据丢失、不可恢复、安全或全站不可用问题 |
| P1 | 3 | Reader 多论文/分栏核心流程在要求的分辨率下不可用或明显破损 |
| P2 | 6 | 可访问性、筛选状态、超大屏阅读宽度、控件目标尺寸 |
| P3 | 7 | 类型尺度、标题结构、Outline 滚动、动效、tooltip、局部滚动细节 |

### 3.1 代表性截图

**Reader Single 1280（Tab 被裁切；顶部自定义工具栏 + 底部原生工具栏同时存在）**

![Reader Single 1280](./ui-audit-screenshots/light/reader-single-1280x800.png)

**Reader Split 1280（双栏 Tab 宽度为 0，右侧工具栏溢出视口）**

![Reader Split 1280](./ui-audit-screenshots/light/reader-split-1280x800.png)

**Tags 1440（筛选生效但主区域没有 tag chip / Clear）**

![Tags 1440](./ui-audit-screenshots/light/tags-1440x900.png)

---

## 4. P1 问题（建议发布前修复）

### P1-01 单栏 Reader 的多论文 Tab 在 1280/1440 被裁切

- **页面/组件**：Reader / Single；`ReaderTabs`、`.v1-pdf-toolbar`、`.v1-pdf-tabs`、`.reader-tabs`。
- **具体问题（实测）**：
  - 1280×800：`.reader-tabs` 可视宽度 **104.2px**，内容宽度 **338px**；两个 tab 各 168px。第一个 tab 只剩约 2/3，第二个 tab 完全不可见。
  - 1440×900：可视宽度 **225.8px** / 内容 **338px**；第一个 tab 完整，第二个只露出约 56px，标签和关闭按钮被裁切。
  - 1920×1080 才达到 **338/338**，两个 tab 完整。
  - 1280 下当前 tab 的关闭按钮位于 x≈469，而 tab strip 右边界约 429，鼠标实际点不到关闭按钮。
  - `.reader-tabs` 设置了 `scrollbar-width: none` 且没有可见的滚动提示；用户不知道这里可以横向滚动。
- **原因**：`.v1-pdf-toolbar` 为 `flex-wrap: nowrap`；`.v1-pdf-tabs` 是 `flex:1; min-width:0; overflow:hidden`；`.v1-pdf-tools` 是 `flex:none`，约 493px 宽。空间不足时，Tab strip 被压到 104/226px，而 tab 仍按 168px 最大宽度渲染；没有按 pane 宽度降级。
- **建议修复**：
  1. 在 `.v1-pdf-panel` / `.v1-pdf-toolbar` 上建立容器查询；宽度 < 700px 时改为“当前 tab + tab 数量下拉/菜单”，或允许工具栏两行。
  2. 保证当前 tab 的最小可读宽度和关闭按钮始终可见；如果保留横向滚动，增加可见的滚动阴影/箭头，不要隐藏 scrollbar 后完全无提示。
  3. 1280/1440 下将 Fit page/Fit width 改为图标 + tooltip，或收进 overflow 菜单，把宽度让给 tab。
- **涉及文件**：`src/styles/app.css`（`.v1-pdf-toolbar` 1415–1440、`.reader-tabs` 1538–1564）；`src/components/ReaderTabs.tsx`；`src/components/PdfWorkspace.tsx`（toolbar 382–428）。
- **可能业务逻辑影响**：用户无法在常见笔记本宽度下切换或关闭第二篇论文，多论文阅读流程被迫中断；误以为只能打开一篇，降低核心功能使用率。

### P1-02 Split 双栏在 1280/1440 下 Tab 消失、工具栏溢出

- **页面/组件**：Reader / Split；两个 `.v1-split-pane`、各自 `.reader-tabs` 与 `.v1-pdf-tools`。
- **具体问题（实测）**：
  - 1280×800：每个 pane 宽 **469px**；每个 pane 的 `.reader-tabs` 可视宽度 **0px**（内容 168px），tab 标签和关闭按钮全部被裁切。
  - 1280 下每个 pane 的 `.v1-pdf-tools` 宽 **492.6px**：左 pane 工具栏右边界 **824.6**，而 pane 右边界 786；右 pane 工具栏右边界 **1293.6**，超过 1280 视口。左 pane 的 Fullscreen/PDF options 落到 pane 外，右 pane 的 PDF options 完全在视口外。
  - 1440×900：每个 pane 的 tab strip 仅 **32.4px**（内容 168px），标签基本不可见；工具栏勉强放下。
  - 1920×1080：tab strip 168px，才恢复正常。
- **原因**：Split 只是把单栏布局一分为二，工具栏仍然按单栏宽度设计；没有 pane 级容器查询，也没有 compact 模式；只在 `max-width: 760px` 做了移动端隐藏，1280/1440 没有降级。
- **建议修复**：
  1. 对每个 PDF pane 使用 `container-type: inline-size`；< 560px 时启用 compact toolbar（只保留翻页、页码、缩放、书签、更多菜单），Tab 使用“当前 + 下拉”。
  2. 工具栏允许 `flex-wrap` 或显式 overflow 菜单，确保任何按钮不越过 pane 边界。
  3. 在 1280 以下暂时禁用 Split，或改为上下堆叠；修复后再开放 1280/1440。
  4. 验收标准：1280 与 1440 的每个 pane 内，tab 标签可见、关闭可点、PDF options 与 Fullscreen 不越界。
- **涉及文件**：`src/pages/Reader.tsx`（split 布局与 `ViewSwitch`）；`src/styles/app.css`（PDF toolbar/pane 规则）；`src/components/PdfWorkspace.tsx`。
- **可能业务逻辑影响**：Split 是“对比阅读”的核心入口；1280/1440 下用户看不到正在读哪篇、无法关闭 tab、无法打开 PDF 选项，等于该功能在主流桌面尺寸不可用。

### P1-03 自定义 PDF 工具栏与 EmbedPDF 原生工具栏重复，形成两套可见控件

- **页面/组件**：Reader / Single 与 Split；`.v1-pdf-toolbar`（自定义顶部）与 EmbedPDF Shadow DOM 内的 `role="toolbar"`（原生底部）。
- **具体问题（实测）**：
  - 1440 单栏：自定义工具栏 **740×44px** 位于顶部；原生工具栏 **700×38px** 位于底部 y≈765，6 个按钮均可见：`Thumbnails`、`Outline`、`View Controls`、`Pan`、`Pointer`、`Search`。
  - 自定义工具栏还有：上一页/下一页、页码、缩小/放大、Fit page、Fit width、书签、下载、全屏、PDF options；其 `PDF options` 菜单又重复了 Search in paper、Outline、Thumbnails、View controls、Fit、Download、Fullscreen。
  - 两套工具栏同时占据约 **82px** 垂直空间；Split 时变成 2 套自定义 + 2 套原生，共 4 条工具栏。
  - 自定义 toolbar 有 `aria-label="PDF controls"`；原生 `role="toolbar"` 无 accessible name。Split 下两个同名 `PDF controls`，屏幕阅读器无法区分左右 pane。
- **原因**：`readerLayout` 把原生 `main` 工具栏放在底部（`place('main', { float: 'bottom-start' })`），同时 `PdfWorkspace` 保留了一整套自定义工具栏；`pdfFeatures` 只关闭了文档 tabs/download，没有关闭原生工具栏。两套 UI 都各自实现搜索、目录、缩略图、缩放等命令。
- **建议修复**：
  1. 明确单一工具栏来源：**推荐保留自定义顶部工具栏，关闭/移除原生 `main` 工具栏**；或者反过来移除自定义重复项、只保留原生，并给原生 toolbar 加 accessible name。
  2. 合并 Search：全局 `Search papers` 与 PDF 内 `Search in paper` 必须在命名和入口上区分；Outline/Thumbnails/View controls 只保留一个入口。
  3. 删除 `PDF options` 菜单中与顶部按钮或原生工具栏重复的项。
  4. 如果暂时保留两套，给左右 pane 的 toolbar 加 `PDF controls (left pane)` / `(right pane)`，但这是次优方案。
- **涉及文件**：`src/components/pdfViewerConfig.ts`（`readerLayout` 11–18）；`src/components/PdfWorkspace.tsx`（顶部 toolbar 382–428）；`src/styles/app.css`。
- **可能业务逻辑影响**：用户可能用错搜索（全局搜索 vs PDF 内搜索）或打开两套 Outline；重复控件造成认知负担、压缩阅读高度；屏幕阅读器遇到两个无区分 toolbar，难以判断当前操作对象。

---

## 5. P2 问题（建议下一迭代修复）

### P2-01 Dark 主题 Library 导航计数 badge 对比度不足

- **页面/组件**：Dark / Library 左侧导航 “Library 8” 计数 badge；`.v1-nav-badge`。
- **具体问题（实测）**：文字 `#838a93`，背景合成后 `rgb(38 45 44)`，11px/600，对比度 **4.02:1**；WCAG AA 普通文本要求 4.5:1。Light 主题无失败。
- **原因**：激活导航使用 `--accent-subtle` 背景，badge 仍用 `--text-tertiary`；Dark 的 tertiary 在 accent-subtle 上不够亮。
- **建议修复**：badge 在激活态使用 `--text-secondary`（Dark `#a7abb2`）或 `--accent-text`；或提高 badge 背景与文字对比；用 4.5:1 回归检查。
- **涉及文件**：`src/components/layout/app-sidebar.tsx`（NavItem badge，29）；`src/styles/app.css`（`.v1-nav-badge` 295）；`src/styles/theme.css`（Dark 180/191）。
- **可能业务逻辑影响**：低视力用户看不清 Library 论文数量；Dark 模式不满足 WCAG AA 的文本对比要求。

### P2-02 Reader 缺少 H1，标题层级倒置；Split 完全没有标题

- **页面/组件**：Reader / Single 的 Paper details 面板；Reader / Split 的 tabpanel。
- **具体问题（实测）**：
  - Single 的可见标题依次是 `H2 "Paper details"`（13px）→ `H3 论文标题`（15px）；没有 H1。论文标题是页面主体，却在语义上从属于 “Paper details”。
  - Split 下没有任何 h1/h2/h3；只有 tabpanel 的 `aria-label`。
  - 对比：Overview/Library/Settings 都有 H1。
- **原因**：Reader 没有使用 `PageHeader`；`PaperContextPanel` 固定用 `<h2>Paper details</h2>`，论文标题用 `<h3>`；Split 隐藏了 context panel 后没有替代标题。
- **建议修复**：为 Reader 增加 H1（可以是视觉隐藏的当前论文标题，或顶部可见标题）；“Paper details” 保持 H2；论文标题不再用低于 panel 的 H3（可视觉隐藏重复或改为 H2）；Split 用 H1 标注当前聚焦论文，并让两个 tabpanel 通过 `aria-labelledby` 关联 tab。
- **涉及文件**：`src/pages/Reader.tsx`（`paneContent` 与 tabpanel）；`src/components/PaperContextPanel.tsx`（h2/h3）。
- **可能业务逻辑影响**：屏幕阅读器用户无法用标题导航确认当前论文；Split 下页面没有标题结构，阅读上下文丢失。

### P2-03 Reader Tab 的 ARIA 结构不合法，关闭按钮被排除在 Tab 序之外

- **页面/组件**：`ReaderTabs` 的 `role="tab"` 元素及关闭按钮。
- **具体问题（实测）**：
  - tab 是 `<div role="tab">`，内部又嵌套 `<button>` 关闭按钮；属于 nested interactive。
  - tab 没有 `id`、没有 `aria-controls`；tabpanel 有 `aria-label`，但没有 `aria-labelledby`。
  - 关闭按钮 `tabIndex={-1}`，从当前 tab 按 Tab 会直接跳到 “Page number”，关闭按钮不可键盘聚焦；只能靠 Delete/Backspace 关闭。ArrowLeft/Right 切换是可用的。
- **原因**：自定义 tab 结构为了鼠标关闭方便，把关闭按钮放进 tab 并把 tabIndex 设为 -1，但没有补齐 WAI-ARIA Tabs 模式所需的关联。
- **建议修复**：tab 本身用 `<button role="tab">`（或保留 div 但移除内部 button 的嵌套），关闭按钮作为 tab 的 sibling；给 tab 加 `id` 与 `aria-controls`，给 panel 加 `aria-labelledby`；关闭按钮可聚焦，或保留 Delete 快捷键作为增强而非唯一入口。
- **涉及文件**：`src/components/ReaderTabs.tsx`（34–70）；`src/pages/Reader.tsx`（tabpanel）。
- **可能业务逻辑影响**：屏幕阅读器读到无效的 tab/button 嵌套；键盘用户不知道如何关闭 tab；触屏用户只能点很小的关闭按钮（见 P2-06）。

### P2-04 Tags 筛选生效，但主区域没有 tag chip、结果计数或清除入口

- **页面/组件**：Library / Tags 状态；Library toolbar 与左侧 Tags 列表。
- **具体问题（实测）**：点击 `Language` 后表格只剩 2 行；侧栏 `Language 2` 高亮；主区域 toolbar 文本只有 `ImportanceView`，没有 “Tag: Language”、结果数或 Clear；`Clear scope` 按钮不存在（它只在 `w.scope !== 'all'` 时渲染）。`light-tag-state.json` 记录 `clearScope: []`、`toolbarText: "ImportanceView"`。
- **原因**：tag 状态由 `w.tag` 管理，但 `Library.tsx` 的清除按钮只判断 `w.scope`；主 toolbar 没有渲染 tag 条件。
- **建议修复**：在 toolbar 增加可移除的 chip `Tag: Language ×`、结果计数（如 “2 papers”），并提供 `Clear filters`；`reset()` 已会清 tag，但需要让入口在 tag-only 状态可见。侧栏折叠/移动端时尤其需要。
- **涉及文件**：`src/pages/Library.tsx`（173–175 的 Clear scope）；`src/components/Explorer.tsx`（Tags 列表 235–240）；`src/components/data-table/toolbar.tsx`。
- **可能业务逻辑影响**：用户以为论文丢失或 Library 数据异常；在侧栏折叠/移动端主区域仍没有筛选提示，容易陷入“只剩两篇”的困惑。

### P2-05 2560 下 PDF 页面被拉到 1770px 宽，阅读行宽过大

- **页面/组件**：Reader / Single，2560×1440；`embedpdf-viewer` 与 PDF stage。
- **具体问题（实测）**：viewer 宽 **1826px**，PDF 页面图片宽 **1770px（96.9%）**、高 2356px；页面中心偏移 0。1440 下页面宽 684/740（92.4%）尚可。2560 下几乎占满整块 1826px 画布，阅读行宽极长，且高分辨率 raster 占用更大。
- **原因**：默认 `page-width` 缩放且 PDF stage 没有可读最大宽度；`.v1-page` 的 1600px max-width 并不约束 Reader 的 PDF 区域。
- **建议修复**：给 PDF stage/页面容器设置 `max-width: 1100–1200px` 并居中，或 ≥1920 时默认 `page-fit`；把多余宽度留给 Paper details 或留白；验证 2560 下不再横向铺满。
- **涉及文件**：`src/styles/app.css`（Reader/PDF stage 尺寸）；`src/components/PdfWorkspace.tsx`；`src/components/pdfViewerConfig.ts`（初始 zoom `page-width`）。
- **可能业务逻辑影响**：大屏用户阅读疲劳、滚动距离变长；PDF raster 更大，内存/渲染成本上升。

### P2-06 交互目标尺寸与控件高度没有统一尺度

- **页面/组件**：全站；Reader tab 关闭、Paper details 标签/Edit、Library 分类 chip、PDF 与主界面按钮。
- **具体问题（实测）**：
  - `.reader-tab-close` **18×18px**，无 `::after` 扩展，低于 WCAG 2.5.8 的 24×24 最小目标。
  - Paper details 的 tag 按钮高 **22px**；Library 分类 chip 高 **20px**；`Edit` 按钮约 **20.3×16.5px**。
  - 复选框视觉 16px，但有 `::after` 24px 命中区，**通过**；页码 input 26×16.5 但由 28px 高的 `.v1-page-field` 包裹，实际命中区可接受。
  - 控件高度分布：主操作 34px、表格 32px、PDF 28px、侧栏树 30px、移动端 44px；没有 control-size token。
- **原因**：各组件按场景直接写 `h-*`/`size-*`/`min-height`；Reader 与 Paper details 为追求紧凑，目标尺寸低于 24px；没有统一的 density scale。
- **建议修复**：定义 `--control-sm: 28px`、`--control-md: 32px`、`--control-lg: 36px` 与 `--target-min: 24px`；关闭按钮、tag、分类 chip 至少 24×24（触屏场景 44）；把主操作 34 与表格 32 收敛到同一档，或明确“compact/regular”两档。
- **涉及文件**：`src/styles/app.css`（`.v1-tool-button` 1442、`.reader-tab-close` 1581、`.v1-tag` 1912）；`src/components/PaperContextPanel.tsx`（Edit/tag）；`src/pages/Library.tsx`（分类 chip）；`src/components/ui/*` 的尺寸类。
- **可能业务逻辑影响**：触屏/低精度指针容易点错关闭或筛选；控件高度不齐让工具栏视觉节奏不一致，影响“完成度”判断。

---

## 6. P3 问题（打磨项）

### P3-01 类型尺度存在 12.48px 与 10px 的非标准值

- **页面/组件**：Library 侧栏论文行、Paper details 摘要、账户状态、快捷键提示。
- **具体问题（实测）**：`0.78rem` 计算为 **12.48px**，出现在 64 个控件节点（collection paper 行）；`.v1-abstract` 也使用同一字号；`0.625rem` 的 **10px** 出现在 `v1-profile-status`（“Private library connected”）、头像首字母、`⌘K` 键帽、部分索引字母。类型 token 只有 12/14/16/18 等标准档。
- **原因**：局部使用 `0.78rem` 和 `0.625rem` 绕过类型 token；为了塞进侧栏/键帽而选择非标准字号。
- **建议修复**：统一到 12px 或 13px；账户状态至少 11px；10px 仅保留给纯装饰的首字母/键帽，不承载状态信息；在 theme 中增加明确的 `--text-2xs`/`--text-xs` 语义。
- **涉及文件**：`src/styles/app.css`（357、426–430、1873）；`src/components/Controls.tsx`（kbd 10px）；`src/styles/theme.css`（type scale）。
- **可能业务逻辑影响**：信息型状态文字过小，低视力用户难读；字号不连续削弱层级一致性。

### P3-02 Overview 只有 H1，卡片标题不是 heading

- **页面/组件**：Overview 的 Reading rhythm / Research collections / Recently added / Index / Research links。
- **具体问题（实测）**：页面只有 `H1 "Overview"`；`CardHead` 的 label 是普通元素，section 只有 `aria-label`。屏幕阅读器按标题导航时只能看到 Overview，无法跳到各区块。
- **原因**：`CardHead` 没有渲染 heading；Overview 用 `aria-label` 给 section 命名，但没有 heading 层级。
- **建议修复**：让 `CardHead` 渲染 `h2`（或视觉隐藏的 h2），保留现有视觉样式；保持 Library/Settings 已有的 h1→h2 结构。
- **涉及文件**：`src/pages/Overview.tsx`；`src/components/v1/Surface.tsx`（CardHead）。
- **可能业务逻辑影响**：屏幕阅读器用户难以快速定位“最近添加/收藏/索引”区块；属于结构性 a11y 问题，不影响鼠标用户。

### P3-03 Paper outline 不是独立滚动区

- **页面/组件**：Reader / Paper details / Paper outline。
- **具体问题（实测）**：`.v1-outline` 只有 `display:flex`，没有 `max-height`/`overflow`；它在 `.v1-context-scroll` 内，整个 Paper details 一起滚动。当前 fixture 只有 1 个 outline entry，高度 28px，所以短内容看不出问题；长目录会把 Tags/Reading progress 推得很远。
- **原因**：Outline 依赖外层 context scroller，没有独立区域。
- **建议修复**：给 outline 列表设置 `max-height`（如 240–320px）和 `overflow-y:auto`，或根据条目数动态启用；如果最终保留原生 Outline 面板（见 P1-03），则删除自定义 outline 的重复实现。
- **涉及文件**：`src/styles/app.css`（`.v1-context-scroll` 1815、`.v1-outline` 1878）；`src/components/PaperContextPanel.tsx`。
- **可能业务逻辑影响**：长 PDF 的目录与标签/进度互相挤占滚动位置，查找章节变慢；短 PDF 无影响。

### P3-04 `prefers-reduced-motion` 覆盖不完整

- **页面/组件**：侧栏菜单按钮、部分 shadcn 按钮、可折叠区域。
- **具体问题（实测）**：`reduce` 下 keyframe 动画均为 `none`，但仍有 **18 个**控件保留 `0.18s/0.2s` 的 `color, background-color, border-color, box-shadow` transition；另有 `width, height, padding` 与 `margin, opacity` 的 transition 未被关闭。没有发现 transform 位移动画。
- **原因**：`app.css` 的 reduce 规则只覆盖 `.v1-*` 与 Radix content，没有覆盖 `sidebar-menu-button`、通用 Button 等 shadcn 类；布局 transition 也未处理。
- **建议修复**：在 `prefers-reduced-motion: reduce` 下为 sidebar/menu/button 与布局过渡增加逐项 `transition: none`；保留必要的即时颜色反馈，不用全局 `0.01ms` 一刀切。对照 `motion` 指南按规则覆盖。
- **涉及文件**：`src/styles/app.css`（2528–2570）；`src/components/ui/sidebar.tsx`；`src/components/ui/button.tsx`。
- **可能业务逻辑影响**：对动效敏感的用户仍会看到布局/颜色过渡；不阻塞操作，但降低无障碍完成度。

### P3-05 PDF 工具栏只用原生 `title`，且文案与 accessible name 不一致

- **页面/组件**：PDF toolbar 的 `Download PDF`、`Fullscreen`、`PDF options`、tab 关闭按钮。
- **具体问题（实测）**：hover `Download PDF` 后 `[role="tooltip"]` 数量为 **0**，只有 `title="Download original"`；按钮的 `aria-label` 是 `Download PDF`。键盘聚焦不会出现 tooltip；侧栏/设置/主题切换则使用 Radix Tooltip，交互不一致。
- **原因**：PDF 高频按钮直接使用 HTML `title`，没有复用现有 `Tooltip` 组件；`title` 与 `aria-label` 是两套文案。
- **建议修复**：给 icon-only PDF 控件统一包 `Tooltip`（hover + focus 均可触发），并让 tooltip 与 accessible name 使用同一文案；`Download original` 若要保留，应改为 `Download PDF (original)` 并同步 aria-label。
- **涉及文件**：`src/components/PdfWorkspace.tsx`（385–428）；`src/components/ReaderTabs.tsx`（关闭按钮 title）。
- **可能业务逻辑影响**：触屏与键盘用户没有悬停提示；下载/全屏等动作的含义依赖图标猜测；文案不一致会让屏幕阅读器与视觉提示对不上。

### P3-06 1280 Settings 左侧子导航出现 7px 横向滚动

- **页面/组件**：Settings / 左侧 section 导航；`ScrollArea orientation="horizontal"`。
- **具体问题（实测）**：1280 下内部滚动容器 `scrollWidth 187` / `clientWidth 180`，多出 7px；形成嵌套横向滚动，但内容并没有明显需要横滚。
- **原因**：`min-w-40` + 按钮 padding/焦点环让内容略超出 ScrollArea 视口；桌面端仍启用了 horizontal ScrollArea。
- **建议修复**：桌面 md 断点下移除 horizontal ScrollArea（改为普通 nav），或让宽度 `auto`/增加内边距；确保最后一项的 focus ring 不被裁切。
- **涉及文件**：`src/pages/Settings.tsx`（ScrollArea/nav）；`src/styles/app.css`（settings 侧栏）。
- **可能业务逻辑影响**：出现无意义的滚动条/焦点环被裁切，影响完成度；不阻塞设置操作。

### P3-07 Library 表格开启 Tags 列后出现横向滚动，且首列不粘性

- **页面/组件**：Library 表格 1280；`TabsContent value="table"` 内的 `.v1-table-scroll`。
- **具体问题（实测）**：显示 Tags 列时内部 `scrollWidth 795` / `clientWidth 674`，需要横向滚动；Actions 列和部分 Status 在视口外。默认隐藏 Tags/Importance 时不出现。
- **原因**：表格使用固定列宽总和 + `overflow-x-auto`，这是有意的响应式表格策略；但没有 sticky 首列/滚动提示。
- **建议修复**：保留横向滚动作为兜底，增加 sticky selection/Title 列或列优先级（窄宽度自动隐藏低优先级列）；提供渐隐边缘提示。不要简单去掉滚动，否则会压缩列内容。
- **涉及文件**：`src/pages/Library.tsx`（193–196 表格容器/列宽）；`src/styles/app.css`（表格）。
- **可能业务逻辑影响**：用户开启 Tags 后看不到行操作，需要先横向滚动；属于可发现性问题，不是数据错误。

---

## 7. 优先级修复计划

### Phase 1 — 发布前（P1）

1. **先决定 PDF chrome 架构（P1-03）**
   - 保留自定义顶部工具栏，关闭原生 `main` 工具栏；或反过来只保留原生。
   - 合并 Search/Outline/Thumbnails 入口，删除 `PDF options` 中的重复项。
   - 验收：任意尺寸下每个 pane 只有一套 PDF 工具栏；Search 只有一个入口；原生 toolbar 若保留必须有 accessible name。

2. **修复 Reader Tab 与 Split 的响应式布局（P1-01 / P1-02）**
   - 在 PDF pane 上建立容器查询；1280/1440 启用 compact toolbar + tab 下拉/当前 tab。
   - 确保 tab 标签、关闭按钮、PDF options、Fullscreen 都在 pane 内。
   - 验收：1280/1440 单栏与 Split 均能切换/关闭两个 tab；无元素越过 pane 或视口；截图回归。

3. **回归矩阵**
   - 至少覆盖 1280×800、1440×900 的 Single/Split，各 Light/Dark；再加 1920×1080。
   - 增加 DOM 断言：tab strip `clientWidth >= 140`（或使用下拉后的等价断言）、`.v1-pdf-tools` 右边界 ≤ pane 右边界、每 pane `role=toolbar` 数量为 1。

### Phase 2 — 下一迭代（P2）

4. **无障碍批次（P2-01 / P2-02 / P2-03 / P2-06）**
   - Dark badge 对比度；Reader H1/标题层级；tab ARIA 与关闭按钮键盘路径；24px 目标尺寸与 control token。
5. **筛选可发现性（P2-04）**
   - tag chip + 结果计数 + Clear filters；覆盖侧栏折叠/移动端。
6. **超大屏阅读（P2-05）**
   - PDF stage 最大宽度或 ≥1920 默认 fit-page；验证 2560。

### Phase 3 — 打磨（P3）

7. 类型尺度、Overview heading、Outline 独立滚动、reduced-motion 覆盖、tooltip 统一、Settings 7px 横滚、Library 表格 sticky/滚动提示。
8. 建立视觉回归基线：把本次 56 张截图中的关键 12 张（1280/1440 Single/Split Light/Dark、Tags、Settings）纳入 CI 截图对比，避免 P1 回归。

## 8. 验收清单（建议直接作为修复 PR 的 Definition of Done）

- [ ] 1280/1440 Single：两个 tab 均可见，当前 tab 关闭按钮可点；Tab strip 不再被压到 104/226px。
- [ ] 1280/1440 Split：每个 pane 的 tab 可见、可切换、可关闭；无 toolbar 元素越过 pane 右边界。
- [ ] 任意 Reader 尺寸：每个 pane 只有一套 PDF 工具栏；Search/Outline 只有一个入口。
- [ ] Reader 有 H1；Single 与 Split 的 heading 顺序可通过屏幕阅读器标题导航验证。
- [ ] tab 有 `aria-controls`、panel 有 `aria-labelledby`；关闭按钮可通过键盘到达。
- [ ] Dark Library badge ≥ 4.5:1；全站 Light/Dark 抽检无新的 < 4.5 文本。
- [ ] Tags 状态有可见 chip、结果数与清除入口；侧栏折叠时仍可见。
- [ ] 2560 PDF 页面宽度不超过设定的可读上限；页面仍居中。
- [ ] 关闭按钮/tag/chip 目标 ≥ 24×24；主操作与表格控件高度落在统一档位。
- [ ] `prefers-reduced-motion: reduce` 下无布局 transition；tooltip 在 hover 与 focus 均可用。
