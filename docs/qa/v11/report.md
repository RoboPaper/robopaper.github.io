# RoboPaper v11 — Overview 高度比例与全局 Liquid Glass 圆角体系

日期：2026-12-12  
范围：Light / Dark、1440 / 1920 / 2560 / 3840 / 1024 / 390、Overview、Library（Table / Folders）、Reader（Single / Split）、Sidebar、浮层、表单与分页。  
约束：只调整高度比例和圆角；不改品牌色、字体、玻璃材质、背景、阴影或页面结构；仅在明确指令后提交/推送，不单独手动部署。

## 结论

- Overview 桌面端第一行提高到约 `318–340px`，1440 下 `+15.3%`；第二行相应减少 `42.2px`，1440 下 `-9.3% ~ -9.7%`。第一行两卡底边、第二行三卡底边仍分别严格对齐。
- 全局圆角收敛为一套 token：`6 / 8 / 12 / 20 / 24 / 28 / full`。控制件为 `12`，小型控件/图标为 `8`，大玻璃面为 `20`，模态为 `24`，Sidebar shell 为 `28`。
- Library 表格、文件夹视图、Sidebar、Reader、弹层、分页、标签均已接入；Light/Dark 使用同一组值，无第二套暗色半径。
- 桌面端没有改卡片内容、顺序或宽度；移动端保持自然高度。没有用假 padding、per-card 固定 height、`flex: 1` 撑满或 `space-between` 改变内容布局。

## 0. Phase 0 基线

审计对象：本地 `HEAD 7821acd` + 已部署构建（`https://robopaper.github.io/`），运行在 `http://127.0.0.1:5173`。  
基线截图：`docs/qa/v11/before/`。

基线关键值：

| 项目 | 基线 |
| --- | --- |
| Overview 第一行（Reading rhythm / Research collections） | 1440：275.8px；1920：298.1px；2560：298.5px；3840：298.5px |
| Overview Recently added | 1440：455.1px；1920：609.2px；2560：968.8px；3840：1688.8px |
| Overview Index / Research links | 1440：218.6px each；1920：295.6px each |
| Sidebar 底边 | 与 Recently added、Research links 底边对齐 |
| 主卡片 | 24px |
| 页面搜索 / Add paper | 16px |
| Sidebar shell | 32px |
| Library 统计卡 / 列表 / rail | 18px / 22px / 22px |
| Dropdown / Popover / Dialog | 12px / 12px / 32px |
| Reader PDF·Details / 工具按钮 / switch | 24px / 12px / 8px（knob 6px） |
| Table row | 0px（hover 为整行背景） |

## 1. 全局半径 token

位置：`src/styles/theme.css:4-17`。全局映射：`src/styles/radius.css`。

| Token | 值 | 用途 |
| --- | --- | --- |
| `--radius-xs` | 6px | checkbox、关闭小按钮、极小内联块 |
| `--radius-sm` | 8px | 图标按钮、菜单项、tab、表格 hover 边缘、嵌套 collection |
| `--radius-md` | 12px | 输入、搜索、按钮、toolbar、分页、过滤器、Reader 工具 |
| `--radius-lg` | 20px | 主卡片、统计卡、列表框架、Reader 面板、Popover |
| `--radius-xl` | 24px | Dialog / Sheet / 大模态 |
| `--radius-2xl` | 28px | Sidebar shell |
| `--radius-full` | 9999px | Tag、Badge、圆形控件 |
| `--radius-control` / `--radius-input` | `--radius-md` | 控件与输入 |
| `--radius-panel` / `--radius-card` | `--radius-lg` | 面板与卡片 |
| `--radius-floating` | `--radius-xl` | 浮层/模态 |
| `--radius-shell` | `--radius-2xl` | Sidebar 外壳 |

说明：建议的 `lg=16 / xl=20` 会显著压平当前 24px 玻璃卡片。为优先保留现有视觉语言，主玻璃面采用相邻的 `lg=20`，模态采用 `xl=24`；中间层仍为 `md=12`，小控件为 `sm=8`。这是本次唯一有意保留的“相邻 token”选择，未引入第二套暗色值。

## 2. Overview 高度

位置：`src/styles/overview.css:10-11`。

```css
--overview-top-min: clamp(318px, 17.8vw, 340px);
grid-template-rows: minmax(var(--overview-top-min), auto) minmax(0, 1fr);
```

这里只给第一行一个共享的最小轨道；超过最小值后仍由内容决定，没有给单个卡片写 `height`，没有 `flex: 1` 撑满，也没有 `space-between`。第一行两卡同高来自它们本来就在同一个 grid row，而不是新加的等高规则。

| 视口 | 第一行 before | 第一行 after | 变化 | Recently added before → after | 变化 | Index / Research before → after | 变化 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1440 × 900 | 275.8 | **318.0** | **+42.2 / +15.3%** | 455.1 → **412.9** | **−42.2 / −9.3%** | 218.6 → **197.5** | **−9.7%** |
| 1920 × 1080 | 298.1 | **340.0** | **+41.9 / +14.1%** | 609.2 → **567.3** | **−41.9 / −6.9%** | 295.6 → **274.6** | **−7.1%** |
| 2560 × 1440 | 298.5 | **340.0** | **+41.5 / +13.9%** | 968.8 → **927.3** | **−41.5 / −4.3%** | 475.4 → **454.6** | **−4.4%** |
| 3840 × 2160 | 298.5 | **340.0** | **+41.5 / +13.9%** | 1688.8 → **1647.3** | **−41.5 / −2.5%** | 835.4 → **814.6** | **−2.5%** |

对齐验证：

- 1440：Reading rhythm / Research collections 底边 `443.1`；Recently added / Research links 底边 `874.0` = Sidebar 底边 `874.0`；Index 底边 `658.5`。
- 1920、2560、3840 同样保持 Sidebar 底边对齐。
- 内容完整性：1440、1920、2560、3840、1024 下所有 Overview 卡片 `scrollHeight <= clientHeight`，无文字/数据裁切。
- 1440 与 1920 的卡片宽度、顺序、内容未变；只改变了第一行轨道高度和第二行的剩余高度。

关于百分比：页面总高被 Sidebar 底边锁定，第一行增加多少像素，第二行就减少多少像素，因此无法在 2560/3840 上同时让“上 +10~15%”和“下 −10~15%”成立而不改变整页高度或释放 Sidebar 底边。1440 已达到几乎对称的目标（+15.3 / −9.3），1920 为 +14.1 / −6.9。为遵守既有的“第二行贴 Sidebar 底边”要求，没有通过增加空白或改页面高度来伪造百分比。

### Tablet / Mobile

| 视口 | 行为 |
| --- | --- |
| 1024 | 两列自然布局，第一行 279.1px（内容决定，不套用桌面 318px 最小轨道）；第二行 475 / 228.5px；无横向溢出、无裁切 |
| 390 | `grid-template-rows: none`；卡片高度保持 330 / 300 / 430 / 161.9 / 150；文档横向溢出 0 |

## 3. 组件映射与实际计算值

| 组件 | 选择器 | Before | After | Token |
| --- | --- | ---: | ---: | --- |
| Overview 主卡片 | `.v1-card` | 24 | **20** | `lg` |
| Overview 指标/集合行 | `.v1-metric` / `.v1-collection-row` | 13 / 12 | **12 / 12** | `md` |
| Overview Index 按钮 / Research link | `.v1-index-action` / `.v1-research-link` | 12 / 10 | **8 / 8** | `sm` |
| 页面搜索 / Add paper | `.v1-search` / `.primary-action` | 16 / 16 | **12 / 12** | `md` |
| Sidebar shell | `.v1-sidebar` | 32 | **28** | `2xl` |
| Sidebar 主导航 | `.v1-nav-item` | 13 | **12** | `md` |
| Sidebar account 按钮 | `.v1-account-action` | 9 | **8** | `sm` |
| Sidebar 集合菜单 / tree row | `sidebar-menu-button` / `treeitem` | 10 / 9 | **8 / 8** | `sm` |
| Sidebar profile / avatar | `.v1-profile` / `.v1-avatar` | 10 / 10 | **12 / 12** | `md` |
| Sidebar 品牌 | `.v1-brand-link` / `.v1-brand-mark` | 14 / 12 | **12 / 12** | `md` |
| Library 统计卡 | `.v1-stat` | 18 | **20** | `lg` |
| Library 列表框架 | `.v1-library-panel` | 22 | **20** | `lg` |
| Library rail / rail item | `.v1-rail` / `.v1-rail-item` | 22 / 8 | **20 / 8** | `lg` / `sm` |
| Library 搜索 / 过滤器 | `.v1-search` / `.v1-toolbar-facet` | 16 / 12 | **12 / 12** | `md` |
| Library tabs / trigger | `tabs-list` / `tabs-trigger` | 8 / 6 | **12 / 8** | `md` / `sm` |
| Library 分页按钮 / select | `pagination [button]` / `select-trigger` | 12 / 12 | **12 / 12** | `md` |
| Table header 顶角 | `thead th:first-child/last-child` | 由面板裁切 | **20 / 20** | `lg` |
| Table row hover / selected | `tbody tr > td` | 0 | **8 边缘** | `sm` |
| Folder row hover | `.folder-paper:hover` | 0 | **8** | `sm` |
| Dropdown menu | `dropdown-menu-content` | 12 | **12** | `md` |
| Popover | `popover-content` | 12 | **20** | `lg` |
| Select content | `select-content` | 12 | **12** | `md` |
| Dialog / Sheet | `dialog-content` / `sheet-content` | 32 | **24** | `xl` |
| Menu / select item | `dropdown-menu-item` / `select-item` | 8 | **8** | `sm` |
| Tooltip | `tooltip-content` | 6 | **8** | `sm` |
| Badge | `badge` | 4 | **full** | `full` |
| Checkbox / radio | `checkbox` / `radio-group-item` | 4 | **6** | `xs` |
| Toast | `data-sonner-toast` | 默认 | **20** | `lg` |
| Reader PDF / Paper Details | `.v1-pdf-panel` / `.v1-context-panel` | 24 / 24 | **20 / 20** | `lg` |
| Reader 顶部 dock / 工具按钮 | `.v1-reader-top-actions` / `.v1-tool-button` | 12 / 12 | **12 / 12** | `md` |
| Reader 页码框 / view switch | `.v1-page-field` / `.reader-view-switch` | 12 / 8 | **12 / 12** | `md` |
| View switch knob | `.reader-view-switch-knob` | 6 | **8** | `sm` |
| Reader tab / PDF tabs | `reader-tab` / `pdf-tabs tab` | 8 / 8 | **8 / 8** | `sm` |
| Paper tag | `.v1-tag` | 7 | **full** | `full` |
| Related row / outline | `.v1-related` / `.v1-outline-item` | 10 / 7 | **8 / 8** | `sm` |
| Split pane / tabbar | `.reader-split-pane` / `.reader-split-tabbar` | 8 | **12** | `md` |
| PDF canvas 底角 | `embedpdf-stage` / `pdf-overlay` / `part(panel)` | 22 | **20** | `lg` |

## 4. Library 结果

- Table、Folders 两种视图都使用 `20px` 外框；表头首/末单元格顶角 `20px`，表格容器和 header wrapper 不再出现更紧的 4–8px 内层圆角。
- 表格行保持连续：整行 `background: transparent`，hover/selected 背景落在 `td` 上；首末 `td` 的上下边缘为 `8px`，中间单元格保持 0，避免把每行做成独立卡片。颜色仍使用原来的 `--v1-glass 42%` / `--v1-accent-soft`，未改透明度或色值。
- Folders 的 `.folder-paper` 只在 hover 时出现 `8px` 圆角，行本身仍连续。
- 工具栏、搜索、过滤、tabs、分页、每页条数 select 均落在 `12 / 8` 控制半径；Dropdown 仍为 `12`，Popover 为 `20`。
- 浮层通过 Radix portal 渲染，没有给 `.v1-library-panel` 增加 clipping 规则；表格横向滚动仍在 wrapper 内。
- 1440、1920、390 下 Library 无文档级横向溢出；390 四个统计卡全部 `20px`。

截图：`after/library-light-1440.png`、`after/library-light-1920.png`、`after/library-light-390.png`、`after/library-folders-light-1440.png`、`after/library-dark-1440.png`、`after/library-folders-dark-1440.png`。

## 5. Reader 与 Sidebar 结果

Reader：

- Single：PDF 面板和 Paper Details 面板 `20px`；顶部 dock、工具按钮、页码、switch `12px`；switch knob / tab `8px`；tag 为 full；相关内容、顺序、宽度未改。
- Split：外层 PDF 面板仍为 `20px`，两个 pane 和 tabbar 为 `12px`；分隔条保持 0（不是可见卡片，不应有圆角）。
- PDF 画布底部圆角与面板一致为 `20px`，没有出现 24px 外壳配 4–8px 内层的割裂。
- 390 窄宽度下 Reader 文档横向溢出为 0。

Sidebar：

- shell `28px`，主导航 `12px`，account/footer 小按钮 `8px`，profile/avatar `12px`，集合树行 `8px`；层级从外到内为 28 → 12 → 8，未把所有盒子做成同一圆角。

## 6. Light / Dark 与响应式

- token 只在 `:root` 定义；`.dark` 没有覆盖任何半径。Light/Dark 下同一组 selector 的计算值一致（测试覆盖 Sidebar、PDF、Details、Dialog、Popover）。
- 1440、1920、2560、3840：桌面比例和圆角；1024：自然两列；390：自然高度 + 移动圆角。
- 所有宽度文档横向溢出为 0；Overview 卡片无 `scrollHeight > clientHeight` 裁切。

截图（Light / Dark）：

| 页面 | 1440 | 1920 | 2560 / 3840 / 1024 / 390 |
| --- | --- | --- | --- |
| Overview Light | [before](before/overview-light-1440.png) / [after](after/overview-light-1440.png) | [before](before/overview-light-1920.png) / [after](after/overview-light-1920.png) | [2560](after/overview-light-2560.png) / [3840](after/overview-light-3840.png) / [1024](after/overview-light-1024.png) / [390](after/overview-light-390.png) |
| Overview Dark | [before](before/overview-dark-1440.png) / [after](after/overview-dark-1440.png) | — | — |
| Library Table | [before](before/library-light-1440.png) / [after](after/library-light-1440.png) | [before](before/library-light-1920.png) / [after](after/library-light-1920.png) | [390](after/library-light-390.png) |
| Library Folders | [before](before/library-folders-light-1440.png) / [after](after/library-folders-light-1440.png) | — | — |
| Library Dark | [before](before/library-dark-1440.png) / [after](after/library-dark-1440.png) | — | Folders: [before](before/library-folders-dark-1440.png) / [after](after/library-folders-dark-1440.png) |
| Reader Single | [before](before/reader-light-1440.png) / [after](after/reader-light-1440.png) | [before](before/reader-light-1920.png) / [after](after/reader-light-1920.png) | [2560](after/reader-light-2560.png) / [390](after/reader-light-390.png) |
| Reader Single Dark | [before](before/reader-dark-1440.png) / [after](after/reader-dark-1440.png) | — | — |
| Reader Split | [before](before/reader-split-light-1440.png) / [after](after/reader-split-light-1440.png) | [before](before/reader-split-light-1920.png) / [after](after/reader-split-light-1920.png) | Dark: [before](before/reader-split-dark-1440.png) / [after](after/reader-split-dark-1440.png) |
| Overlays | — | — | Dropdown: [light](after/overlay-dropdown-light-1440.png) · Dialog: [light](after/overlay-dialog-light-1440.png) / [dark](after/overlay-dialog-dark-1440.png) · Popover: [light](after/overlay-popover-light-1440.png) / [dark](after/overlay-popover-dark-1440.png) |

## 7. 改动文件

源码：

- `src/styles/theme.css` — 新 token 尺度，移除旧 `--ui-radius-*` 别名。
- `src/styles/radius.css`（新增）— 全局组件映射、表格行 hover 边缘、表头角、folder hover。
- `src/main.tsx` — 最后引入 `radius.css`。
- `src/styles/v1.css` — v1 语义半径改为 token；替换硬编码 7–32px；PDF 内层底角跟随面板。
- `src/styles/overview.css` — 桌面第一行 min track；Index/Research link token。
- `src/styles/controls-v6.css` — 工具/页码/dock/小 pill token；去掉 `calc(control - 4px)` 等派生值。
- `src/styles/refinement.css` — Dialog/Sheet/Popover/Tooltip/Badge/Tabs 映射。
- `src/styles/reader.css` — Reader tab/switch/knob/split/inspector 映射。
- `src/styles/liquid-glass-v5.css` — legacy 13px/8px → token。
- `src/styles/home.css` / `src/styles/materials.css` — 旧 `--ui-radius-*` 清理。
- `src/components/ui/button.tsx` — 增加 `data-size`（用于图标按钮 `8px`；无行为变化）。
- `src/components/pdfViewerConfig.ts` — PDF viewer 的 `--ui-radius-6` → `--radius-sm`。

测试：

- `tests/design-radius.spec.ts`（新增，3 tests）— token、Overview 高度/对齐/裁切、Library 覆盖层、Reader/Sidebar Light/Dark。
- `tests/design.spec.ts` — 24px 主卡片断言更新为 20px。
- `tests/ui.spec.ts` — Sidebar 32px → 28px。

QA：

- `docs/qa/v11/before/` — 22 张基线截图。
- `docs/qa/v11/after/` — 26 张结果截图（含 1024、深色浮层）。
- `docs/qa/v11/report.md` — 本报告。

未改动：品牌色、字体、玻璃渐变/模糊/阴影、背景、页面结构、业务逻辑、数据。本次只提交源码、测试与审计产物；推送后由仓库现有的 GitHub Pages 流程构建，未单独手动部署。

## 8. 验证

| 命令 | 结果 |
| --- | --- |
| `pnpm check` | 通过 |
| `pnpm lint` | 通过 |
| `pnpm test` | 4 files / **27 tests passed** |
| `pnpm build` | 通过（仅 Vite/Rolldown 对依赖 `"use client"` 的既有提示） |
| `pnpm exec playwright test --config=playwright.design.config.ts` | **31 passed**（design + design-glass-v5 + design-screens + 新增 design-radius） |
| `pnpm exec playwright test --project=chromium` | **54 passed / 5 skipped** |
| 临时响应式审计 | 1024 / 1920 / 2560 / 3840 卡片无裁切；390 Library/Reader 文档横向溢出 0 |

## 9. 保留的取舍

- 大玻璃面没有压到建议的 `lg=16`：当前 24px 卡片是既有视觉语言的一部分，压到 16 会明显改变观感；因此主玻璃面用 20，模态用 24，并在报告中明确为相邻 token 选择。
- 2560/3840 下第二行的高度下降百分比小于 10%：这是“页面总高固定 + 第二行贴 Sidebar 底边”的算术结果。若强行让下方减少 10–15%，要么上方超过 15%，要么释放 Sidebar 底边/改整页高度，均违反本次约束，未做。
- `2px` 仅保留在 Sidebar resize 指示线这类不可见装饰上；`5px 5px 2px 2px` 仅保留在 Overview 周柱图的数据装饰上，不参与组件圆角体系。
