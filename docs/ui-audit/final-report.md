# RoboPaper UI 审计修复最终报告

- 基线提交：`82527b7a55da8ae617513ebb61ce2e185a5bd50f`
- 分支：`main`
- 工作区：`/Users/RoboHyperX/Project/PaperWeb/robopaper.github.io`
- 报告日期：2026-12-13
- 结论：审计中的 **3 个 P1、6 个 P2、7 个 P3，共 16 项全部标记为 FIXED**。没有把未验证项标成通过；验证边界见第 7 节。
- 未执行 GitHub push。

---

## 1. 总览

| ID | 结果 | 关键修复 | 主要文件 |
| --- | --- | --- | --- |
| P1-01 | FIXED | PDF 工具栏改为 pane 容器查询两行布局；tab 条独立滚动/收缩；close 始终在 pane 内且 ≥24px | `PdfWorkspace.tsx`、`ReaderTabs.tsx`、`app.css` |
| P1-02 | FIXED | 每个 Split pane 独立容器查询；compact 工具条不越界；左右 pane 独立 tab | `PdfWorkspace.tsx`、`Reader.tsx`、`app.css` |
| P1-03 | FIXED | 保留自定义顶部 PDF 工具栏；用官方 `Layout.removeBar(['pager','main'])` 关闭原生上下栏；删除 PDF options 重复项；搜索命名区分 | `pdfViewerConfig.ts`、`PdfWorkspace.tsx` |
| P2-01 | FIXED | Dark 激活 Library badge 使用 accent-text，实测对比度 9.34:1 | `app.css` |
| P2-02 | FIXED | Reader 增加 sr-only H1；Paper details/H3 层级；tabpanel `aria-labelledby` | `Reader.tsx`、`PaperContextPanel.tsx` |
| P2-03 | FIXED | 合法 tab 语义：无嵌套交互、完整 id/aria-controls/aria-selected；close 可键盘到达；roving tabindex | `ReaderTabs.tsx`、`Reader.tsx` |
| P2-04 | FIXED | scope/tag chip、结果数、Clear filters；单项清除、scope+tag 组合、tag+Importance 组合 | `Library.tsx`、`Explorer.tsx`、`data-table/toolbar.tsx` |
| P2-05 | FIXED | 2560 默认 Fit page；Fit width 主体 1184px（≤1200）居中；保留缩放与 Split | `PdfWorkspace.tsx`、`app.css` |
| P2-06 | FIXED | 新增控制尺寸 token；close 24×24、桌面控件 32/36、触摸 44 | `theme.css`、`app.css` |
| P3-01 | FIXED | 新增 `--text-2xs/--text-xs`；正文 12/13px；账号状态 11px；10px 仅 avatar/keycap | `theme.css`、`app.css` |
| P3-02 | FIXED | Overview CardHead 改为真实 H2，视觉不变 | `components/v1/Surface.tsx` |
| P3-03 | FIXED | 保留原生 Outline 面板，删除 Paper details 中重复的自定义 outline 列表 | `PaperContextPanel.tsx`、`Reader.tsx`、`app.css` |
| P3-04 | FIXED | reduced-motion 覆盖 Button/Sidebar/表格/表单/图标；四个页面实测 0 个残留 transition | `app.css` |
| P3-05 | FIXED | PDF 图标控件统一 Radix Tooltip（hover+focus），文案与 aria-label 一致；Download 改名 | `PdfWorkspace.tsx`、`ReaderTabs.tsx` |
| P3-06 | FIXED | 1280 Settings 去掉横向 ScrollArea；桌面纵向 nav；移动端保留下拉/焦点环 | `Settings.tsx` |
| P3-07 | FIXED | 宽表横向回退、首列/末列 sticky、Actions 常驻、边缘渐隐、溢出提示 | `Library.tsx`、`app.css` |

---

## 2. P1 详细结果

### P1-01 Reader 工具栏/tab 在 1280/1440 被裁切

**原因**：工具栏按视口而不是 PDF pane 做响应式；tab 条 `flex:1` 被工具区挤压，close 被裁到 pane 外；split 时问题叠加。

**实现**：
- `.pdf-shell` 成为 `container-type:inline-size`，容器名 `pdf-pane`。
- `@container pdf-pane (max-width: 820px)` 下工具栏切为两行：tab 行 + 工具行；工具按钮隐藏文字标签，仅保留图标 + tooltip；tab 条可横向滚动并 `scroll-snap`，当前 tab 保持可见。
- tab 最大宽度 `11rem`，close 固定 24×24，opacity 提高；tab 用 `scrollIntoView` 保证选中项可见。
- 单栏 1280/1440、split 1280/1440 均实测无 tab 或按钮越过 pane 边界。

**实测 1280 单栏**：工具栏 618.8×73；tab 条 `clientWidth=355 / scrollWidth=355`；close 24px，右边界 675，pane 右边界 935.8；`document.scrollWidth=1280`；原生 `main` 栏 0 个。

**实测 1280 Split**：pane 469px；工具栏 467×73；左工具区右边界 779（pane 右 786），右工具区右边界 1248（pane 右 1255）；左右 tab 条 355/355、176/176，均无溢出；close 均可见。1440 Split pane 549px、工具栏 547×73，工具区 535px 完整落在 pane 内。

**修复前 / 后（Light 1280 单栏）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/light/reader-single-1280x800.png) | ![after](../ui-audit-screenshots/after/light/reader-single-1280x800.png) |

**修复前 / 后（Light 1280 Split）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/light/reader-split-1280x800.png) | ![after](../ui-audit-screenshots/after/light/reader-split-1280x800.png) |

### P1-02 Split 两个 pane 的 PDF 工具栏互相挤压/越界

**原因**：Split 仍共用整页布局假设，右侧工具条按整个 viewport 计算宽度，1280 时右边界越出视口。

**实现**：每个 `.pdf-shell` 独立容器查询；左右 pane 各自的 tab/toolbar 不再共享宽度；`ReaderTabs` 接收 `idPrefix/panelId`，左右 tab 和 panel id 全部唯一；工具栏 label 区分 `PDF controls — left pane` / `PDF controls — right pane`。

**实测**：1280/1440/1920 Split 均无横向页面滚动；工具栏高度 73px（两行）或 44px（1920 单行），均 ≤ pane；左右工具区右边界都在各自 pane 内。

### P1-03 双工具栏、重复入口

**原因**：`readerLayout` 把 EmbedPDF 原生 `main` 工具栏浮动到底部，同时保留自定义顶部工具栏；`PDF options` 又重复 Fit/Download/Fullscreen。

**实现**：
- `readerLayout` 使用官方 `Layout.removeBar(['pager', 'main'])`，移除原生上下栏；没有用 CSS 隐藏。
- 保留自定义 `.v1-pdf-toolbar`，每个 pane 一个 `role="toolbar"` + 区分性 `aria-label`。
- `PDF options` 现在只保留：书签跳转、`Search in paper`、`Outline`、`Thumbnails`、旋转、`View controls`、页面颜色；删除重复的 Fit/Download/Fullscreen。
- `View controls` 改为可用的自定义子菜单（Single page / Two pages / Cover page / Vertical / Horizontal / Paged scroll），不再依赖已被移除的原生 `main` 菜单锚点。
- 全局 `Search papers` 与 PDF `Search in paper` 分别命名；工具栏和菜单入口不再混淆。
- 菜单正文案与 tooltip 一致；`Download PDF (original)` 同步 aria-label/tooltip。

**实测**：`[data-bar="main"]` 与 `[data-bar="pager"]` 在 1280/1440/1920 单栏与 Split 均为 0；`PDF options` 菜单文本中不含 Fit page/Fit width/Download PDF/Fullscreen；每个 pane 只有 1 个 `role=toolbar`。`View controls` 子菜单可打开并执行 `Two pages`，菜单关闭后 PDF 工具条仍正常。

**修复前 / 后（Light 1440 单栏，底部原生栏消失）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/light/reader-single-1440x900.png) | ![after](../ui-audit-screenshots/after/light/reader-single-1440x900.png) |

---

## 3. P2 详细结果

### P2-01 Dark Library badge 对比度

**实现**：`.v1-nav-item[data-active='true'] .v1-nav-badge { color: var(--accent-text); }`，不改变 badge 尺寸/布局。

**实测（WCAG 相对亮度，含 alpha 合成）**：
- Light：fg `rgb(31 74 62)` / bg `rgb(238 244 241)` → **8.94:1**
- Dark：fg `rgb(178 220 201)` / 合成 bg `rgb(38.4 45.0 44.2)` → **9.34:1**
- 均 ≥ 4.5:1。

**修复前 / 后（Dark 1280 Library）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/dark/library-1280x800.png) | ![after](../ui-audit-screenshots/after/dark/library-1280x800.png) |

### P2-02 Reader 标题层级

**实现**：
- Reader 增加 `<h1 className="sr-only">{paper.title}</h1>`，Split 时对当前聚焦 pane 的论文生效。
- `Paper details` 为 H2，论文标题为 H3；tabpanel 使用 `aria-labelledby={activeTabId}`，不再用不一致的 `aria-label`。
- 浏览器可访问名称仍为论文标题。

**实测**：单栏/分栏均恰好 1 个 H1；H2 `Paper details`、H3 论文标题可见；tabpanel 的 `aria-labelledby` 指向当前 active tab 的真实 id。

### P2-03 Tab 语义与键盘

**实现**：
- 每个 tab 是原生 `<button role="tab">`，id 为 `${prefix}-tab-${paperId}`，带 `aria-controls`、`aria-selected`、`tabIndex`（选中 0，其余 -1）。
- tab 外层 wrapper 为 `role="presentation"`；close 是 sibling `<button>`，不与 tab 嵌套。
- tabpanel 有稳定 `id`、`role="tabpanel"`、`aria-labelledby`。
- Close 按钮 `aria-label="Close {title}"`，所有 close 均为 `tabIndex=0`，可用 Tab/Enter 到达和关闭；当前 tab 的 close 也直接可达。
- 键盘支持 ArrowLeft/Right、Home/End、Delete/Backspace、Enter/Space；鼠标点击、中键关闭、拖拽、Split 全部保留。

**实测**：双 tab 下 ArrowLeft/Home/End 切换并移动焦点；关闭按钮 Tab 可达；Enter 关闭后剩余 tab 保持选中；无嵌套 interactive；`tabIndex` 只有 active tab 为 0。

**说明（保留项）**：tablist 内有 per-tab close 按钮（不是嵌套在 tab 内），这是为了保留每个 tab 的独立关闭能力；`aria-controls` 指向每个 pane 的稳定 panel，而不是每个 tab 一个独立 panel。两项都满足本次明确要求，但不是严格 APG 的“tablist 只能含 tab”模式，记录在此避免误报为完全 APG。

### P2-04 筛选状态反馈

**实现**：
- 工具栏显示 `Collection: {name}` / `Scope: {name}` 与 `Tag: {name}` chip，各带 `×` 和明确的 `aria-label`。
- 外部筛选存在时显示 `N papers`，`aria-live="polite"`。
- 单个 chip 只清除自己：tag chip 只 `setTag('')`，scope chip 只 `setScope('all')`。
- `Clear filters` 统一调用 `reset()`，同时清 filters/query/tag/scope；移动端同步。
- 现在支持“先选 collection，再选 tag”的组合筛选；选中 tag 时保留当前 scope（`Explorer.tsx` 的 tag 点击改为 `choose(w.scope, ...)`）。

**实测**：
- 单独 `Language`：2 篇；chip 显示 `Tag: Language`，计数 `2 papers`。
- `Vision-Language-Action` + `Language`：1 篇；同时显示 Collection/Tag 两个 chip 和 `1 paper`。
- 清除 tag chip：回到 2 篇，collection chip 仍在。
- 清除 collection chip：回到 8 篇。
- `Language` + Importance `4+`：2 篇；清 tag 后 importance 仍保留 4 篇；`Clear filters` 回到 8 篇。

**修复前 / 后（Light 1440 Tags）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/light/tags-1440x900.png) | ![after](../ui-audit-screenshots/after/light/library-tags-1440x900.png) |

### P2-05 超大屏阅读宽度与 Fit Page

**实现**：
- `.pdf-shell` 最大 `1240px` 并水平居中，避免 2560 无限拉伸。
- 2560×1440 首次打开/无已保存缩放时默认 Fit page；仅当 `window.innerWidth >= 2200` 且单 pane 容器 ≥1150 时启用，不影响 Split、1280/1440/1920。
- 已有保存视图时不覆盖；Fit page/Fit width 仍可手动切换。
- 修复了 EmbedPDF zoom mode 值（`fit-page`/`fit-width`）与应用状态（`page-fit`/`page-width`）不一致导致的按钮 active 状态错误。

**实测 2560×1440**：shell 1240px，居中；默认 Fit page，页面 921×1226，stage 1280 高，完整页可见；Fit page 按钮 `data-active=true`。切 Fit width 后页面 1184px，左边界 648，stage 620–1860，居中且 ≤1200；未影响 Split。

**修复前 / 后（Light 2560 单栏）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/light/reader-single-2560x1440.png) | ![after](../ui-audit-screenshots/after/light/reader-single-2560x1440.png) |

### P2-06 控件目标尺寸

**实现**：`theme.css` 增加 `--control-sm:28px`、`--control-md:32px`、`--control-lg:36px`、`--target-min:24px`；close/tag/chip 至少 24px；桌面 action 36px；`@media (pointer: coarse)` 下工具/close/tag/chip 44px。

**实测**：
- 桌面 tab close 24×24；`--control-sm/md/lg/target-min` = 28/32/36/24px。
- 触摸上下文 390×844：可见 PDF 工具按钮 44×44、tab close 44×44；页面无横向滚动。

---

## 4. P3 详细结果

### P3-01 字号尺度

**实现**：新增 `--text-2xs:0.6875rem`（11px）、`--text-xs:0.75rem`（12px）、`--text-body-sm:0.8125rem`（13px）；摘要 13px、collection 行 12px、账号状态 11px、周标签 11px、reader view switch 11px。

**实测**：账号状态 computed 11px；`--text-2xs=0.6875rem`；`--text-xs=0.75rem`。移动 Reader 上 10px 以下正文扫描为空。CSS 中仅剩两处 10px：`.v1-avatar`（头像首字母）与 `.v1-search kbd`（快捷键 keycap），均为装饰/键帽，符合约束。

### P3-02 Overview CardHead 标题

**实现**：`CardHead` 的 `<p className="v1-card-label">` 改为 `<h2 className="v1-card-label">`，保留原 class、字体、间距、颜色。

**实测**：Overview 5 个 card label 全部为 H2：`Reading rhythm`、`Research collections`、`Recently added`、`Index`、`Research links`；H1 为 Overview；视觉类未改。

### P3-03 Outline 滚动 / 重复实现

**选择**：保留原生 EmbedPDF Outline 面板（P1-03 的单一工具栏方案），删除 Paper details 中重复的自定义 outline 列表。审计原文允许“如果最终保留原生 Outline，则删除自定义 outline 的重复实现”。

**实现**：`PaperContextPanel` 移除 `outline` prop 和 `Paper outline` 列表；`Reader` 移除 outline 回调与状态；删除死掉的 `.v1-outline` 样式。原生 Outline 从 `PDF options → Outline` 打开，保留完整树形顺序、章节跳转和自身独立滚动。

**实测**：Paper details 不再出现 `Paper outline` 自定义列表；`PDF options → Outline` 打开原生 region，`Introduction` treeitem 可见并可点击；关闭按钮正常。Split 下原生 Outline 仍可用。

### P3-04 reduced-motion

**实现**：在 `@media (prefers-reduced-motion: reduce)` 下逐项关闭 Button、Sidebar wrapper/gap/container/rail/menu、checkbox/switch/select/tabs/dropdown/dialog/sheet、表格行、表单、图标、strong、卡片/导航/tag/chip/tab/tool 等 transition；没有使用全局 `0.01ms` 覆盖。

**实测**：在 `reduce` 媒体下遍历 `/#/`、`/#/library`、`/#/settings`、`/#/reader/demo-1` 所有可见元素，`transitionDuration > 0` 的数量均为 **0**；原有 15/20/5 个残留 transition 已清零。

### P3-05 PDF Tooltip

**实现**：
- `PdfToolButton` 统一使用 Radix Tooltip，hover 与 keyboard focus 都触发；tooltip 内容与 `aria-label` 使用同一 `label`。
- 覆盖 Previous/Next、Zoom、Fit page/Fit width、Bookmark、Download、Fullscreen、PDF options。
- tab close 也使用 Radix Tooltip，内容 `Close {title}` 与 aria-label 一致。
- `Download PDF (original)` 同时用于 aria-label/tooltip；移除冲突的 `Download original` title。

**实测**：hover `PDF options` / `Download PDF (original)` 出现 tooltip（`delayed-open`）；focus `PDF options` / `Fit page` / close 出现 tooltip（`instant-open`）；文案与 aria-label 完全一致；键盘 Tab 可触发。

### P3-06 Settings 1280 横向滚动

**原因**：桌面 nav 被放进横向 `ScrollArea`，1280 时内容超出 7px，出现横向滚动条。

**实现**：移除 Settings 的横向 `ScrollArea`；桌面 nav 为普通 `div` + `nav aria-label="Settings sections"`，`lg:flex-col` 纵向排列；移动端保留原有下拉/横向可用模式与 focus ring。

**实测 1280×800**：`documentElement.clientWidth=1280 / scrollWidth=1280`；nav `clientWidth=180 / scrollWidth=180`；`flexDirection=column`；无横向滚动。Dark 同样通过。

**修复前 / 后（Light 1280 Settings）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/light/settings-1280x800.png) | ![after](../ui-audit-screenshots/after/light/settings-1280x800.png) |

### P3-07 Library 宽表回退

**实现**：
- `.v1-table-scroll` 作为唯一横向滚动容器，table 的 `minWidth` 可以真正溢出（不再被内层 `table-container` 截断）。
- 首列（selection）和末列（Actions）`position:sticky`；Actions 始终在右侧可见。
- 溢出时 `.v1-table-scroll[data-overflow=true]` 加左右 10px 渐隐 mask；并显示 `Scroll horizontally for more columns` 的 `role="status"` 提示。
- 低优先级列保持窄宽（Category 128、Tags 125、Importance 105、Year 112、Status 95）；Title 320、Selection 38 优先。
- 默认隐藏 Tags/Importance，1280 不溢出；在 View 中打开 Tags 后表格 795px > 容器 674px，回退生效。

**实测**：Tags 打开后 `clientWidth=674 / scrollWidth=795`，`data-overflow=true`，提示存在，mask 为 linear-gradient；首/末列 computed `position=sticky`；滚到 `scrollLeft=121` 后首列仍在视口左缘、Actions 右边界仍在容器内；Actions 按钮可见可操作。

**修复前 / 后（Light 1280 Tags）**

| Before | After |
| --- | --- |
| ![before](../ui-audit-screenshots/light/tags-1280x800.png) | ![after](../ui-audit-screenshots/after/light/library-tags-1280x800.png) |

---

## 5. 回归矩阵

### 5.1 截图

`docs/ui-audit-screenshots/{light,dark}/` 与 `after/{light,dark}/` 各 **28 张**，共 **56 张 before + 56 张 after**，与基线同名状态对齐：

- 页面：`overview`、`library`、`library-tags`（基线的 `tags`）、`collections`、`settings`、`reader-single`、`reader-split`
- 主题：Light、Dark
- 分辨率：1280×800、1440×900、1920×1080、2560×1440
- Reader：Single 与 Split 均覆盖；Split 左右各加载不同论文
- 另外验证了 Light/Dark 的对比度、表格 overflow、Settings 无横向滚动和 reduced-motion。

所有 after 截图尺寸与 viewport 一致；Light/Dark 整体亮度抽样分别为约 242–246 / 23–31，确认主题实际生效，不是空白页或单主题重复。

另外，官方 `playwright.design.config.ts` 的 `design-screens` 刷新了 `docs/qa/minimal/after/` 下 **38 张** 既有视觉快照（4 页面 × 4 分辨率 × 2 主题，加 3 分辨率 × 2 主题 Split），并更新 `docs/qa/minimal/visual-metrics.json`：搜索 74.8/33.6/50.1ms，帧中位 16.7ms、p95 16.7ms、>32ms 0，CLS 0.02837，`errors=[]`。

### 5.2 自动化

单元/构建在本机执行；UI 套件在 `http://127.0.0.1:5173` 开发服务器执行；设计门禁在 `http://127.0.0.1:4173` preview 执行（`playwright.design.config.ts` 的默认 webServer 环境）。

| 命令/范围 | 结果 |
| --- | --- |
| `pnpm check`（tsc --noEmit） | 通过 |
| `pnpm lint`（eslint） | 通过 |
| `pnpm test`（Vitest） | **41 passed / 5 files** |
| `pnpm build` | 通过；仅有 Radix/lucide 依赖的 `"use client"` module-directive 既有警告，无错误 |
| 最终全量 Chromium + WebKit `tests/ui.spec.ts` + `tests/home-navigation.spec.ts`（118 tests） | **106 passed, 12 skipped** |
| 其中 Chromium | **54 passed, 5 skipped** |
| 其中 WebKit | **52 passed, 7 skipped** |
| `playwright.design.config.ts`（6 files / 104 tests：design、design-responsive、design-screens、design-ui-ux、design-visual） | **104 passed, 0 skipped**（Chromium + WebKit） |
| 临时 DOM/交互审计（P1/P2/P3 定向） | **7 passed**，随后删除临时 spec/config |

跳过项均为配置条件跳过，不是失败：截图 gate（`ROBOPAPER_SCREENSHOTS`）、`ROBOPAPER_HOME_BASELINE`、Firefox-only forced-colors、Chromium-only fullscreen 等。设计套件无跳过。

### 5.3 逐项验证覆盖

- 1280、1440：单栏/分栏均测试；1920、2560 补充。
- Light、Dark 均测试对比度、Settings、工具栏和 Reader。
- Reader Single/Split 均测试 toolbar、tab、PDF 命令、zoom、原生栏移除。
- 鼠标/键盘：tab 点击、Arrow/Home/End、Enter 关闭、close Tab 聚焦、hover/focus tooltip。
- 功能保留：打开/复用/关闭 tab、中键关闭、拖拽换 pane、Split 切换、PDF 下载、搜索、缩略图、旋转、页面颜色、Outline、缩放状态恢复。
- 设计回归：1280/1440/1920/2560 Light/Dark 的 Overview/Library/Reader/Settings/Split，390/768 响应式，关键控件 2px focus ring，无 glass、无隐藏横向 overflow、关键文本/控件对比度。
- 设计测试已按新结构更新断言：原生 `main` 栏应为 0、上下文 section 为 5（移除重复 Outline 后）、focus 巡检遇到 document body 时结束（body 不是控件，不应要求 focus ring）。

---

## 6. ARIA / WCAG 核对

| 检查 | 结果 |
| --- | --- |
| Reader H1 | 单栏/分栏各 1 个，sr-only 但可访问 |
| Heading 顺序 | H1 → H2 `Paper details` → H3 论文标题；Overview CardHead 为 H2 |
| tablist/tab | 原生 button + role=tab + id + aria-controls + aria-selected + roving tabindex |
| tabpanel | role=tabpanel + 稳定 id + aria-labelledby=active tab id |
| 嵌套交互 | 无；close 为 tab 的 sibling |
| Close 键盘 | 所有 close tabIndex=0；Tab 可到达，Enter 可关闭 |
| Toolbar | 每 pane 一个 `role=toolbar` + `aria-label`；Split 左右名称不同 |
| Tooltip | hover+focus 均触发；内容与 aria-label 一致 |
| Dark badge | 9.34:1 ≥ 4.5:1 |
| Light badge | 8.94:1 ≥ 4.5:1 |
| 表格 | region 有 aria-label/tabIndex；表头 aria-sort 保留；溢出有 role=status 提示 |
| reduced motion | 四类页面所有可见元素 transition 0 |
| 控件尺寸 | 桌面 close 24、controls 28/32/36；触摸 44 |

---

## 7. 剩余问题、限制与回归风险

1. **严格 APG 与本次要求的折中**：tablist 内的 per-tab close 按钮不是 tab，却与 tab 同处 tablist；tab 的 `aria-controls` 指向 pane 级稳定 panel，而不是每 tab 独立 panel。这是为了保留“每个 tab 独立关闭”和“一个 pane 一个 PDF 实例”的现有功能。没有嵌套交互，键盘与读屏可用，但不是严格 tablist 模式。若后续要完全符合 APG，需要把 close 移到外部 action 或改用每 tab 独立 panel。
2. **原生 Outline 的滚动**：按审计允许的第二种方案，删除了重复自定义 Outline，保留原生 Outline 面板；其滚动由 EmbedPDF 面板自身负责，不再使用自定义 `max-height:240–320px`。如果产品要求“自定义列表 + 240–320px 上限”，需要重新引入非重复的单一自定义实现。
3. **2560 Fit page 宽度**：A4 页面在 1440 高的 stage 内 Fit page 时为 921px，这是保持整页可见的结果；阅读宽度上限 1100–1200 在 Fit width 下达到 1184px。两项要求在同一 16:9 视口中不能同时取到 1100+ 且完整页高。
4. **设计门禁与默认门禁分离**：`playwright.design.config.ts` 不在默认 `pnpm e2e` 的 `testMatch` 内，本次已单独执行并通过 104/104；若 CI 只跑默认脚本，不会重复执行设计门禁。设计断言已按 P1-03/P3-03 的最终结构更新（原生 main 栏 0、5 个 context section、focus 遇到 body 结束）。
5. **截图目检限制**：本次执行环境不支持图像输入，无法做人工像素级目检；已生成并校验 56 张 before + 56 张 after 审计截图和 38 张官方设计快照的尺寸、主题亮度、DOM/计算样式与交互断言。没有把“未目检”写成“视觉完全通过”。
6. **已知既有告警**：`pnpm build` 输出 Radix/lucide 的 `"use client"` module-directive 警告，为依赖既有行为，构建成功。
7. **未 push**：所有改动只在本地工作区，未提交/推送 GitHub。

---

## 8. 关键文件

- `src/components/pdfViewerConfig.ts` — 原生 bar 移除、panel 配置
- `src/components/PdfWorkspace.tsx` — 工具栏、tooltip、PDF options、Fit page、容器查询结构
- `src/components/ReaderTabs.tsx` — tab/close 语义与键盘
- `src/pages/Reader.tsx` — H1、Split labels、panel aria-labelledby
- `src/pages/Library.tsx` — filter chips、计数、表格 overflow/sticky
- `src/components/Explorer.tsx` — collection+tag 组合
- `src/components/data-table/toolbar.tsx` — Clear filters
- `src/pages/Settings.tsx` — 桌面纵向 nav、无横向 ScrollArea
- `src/components/PaperContextPanel.tsx` — 删除重复自定义 Outline
- `src/components/v1/Surface.tsx` — CardHead H2
- `src/styles/theme.css` — 控制尺寸与字号 token
- `src/styles/app.css` — 容器查询、表格、reduced-motion、对比度、tooltip 相关视觉
- `tests/ui.spec.ts`、`tests/design*.spec.ts` — UI/设计回归断言（含 P1-03/P3-03 新结构）
- `docs/qa/minimal/after/`、`docs/qa/minimal/visual-metrics.json` — 官方设计套件刷新的 38 张快照与指标

---

## 9. 结论

16 项审计问题均完成对应实现并通过上述验证，未发现本次改动导致的功能回归。最需要后续产品决策的两点是：严格 APG tablist 结构，以及 Outline 选择“原生面板”后不再保留自定义 240–320px 列表；两者都已在第 7 节明确记录，没有把未验证或折中项标成完全通过。
