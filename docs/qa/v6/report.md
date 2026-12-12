# RoboPaper v6 定向 UI 调整报告

基线：`bfd7cae`（与 `origin/main`、线上 `assets/index-D6bTvXG5.js` 对应）。本次基于当前源码直接修改，未提交、未推送、未部署。

## 1. Sidebar 折叠功能移除

已移除桌面侧栏折叠/展开的完整入口和状态链：

- `src/components/layout/app-sidebar.tsx`：删除 `collapsed` 状态与 `v1-sidebar-collapsed` 持久化读取；删除折叠/展开按钮、`Brand compact`、`SidebarContents` 的 `collapsed`/`onToggle` 参数、`data-collapsed`、折叠态 `data-state`、折叠态 resize 禁用、`Cmd+B`/`Ctrl+B` 监听；保留宽度拖拽与双击复位，保留移动端 `Sheet` 导航。
- `src/components/ui/sidebar.tsx`：删除 `SIDEBAR_KEYBOARD_SHORTCUT='b'` 及全局快捷键监听。保留通用 Provider 供移动端使用。
- `src/components/layout/header.tsx`：移除未渲染 Header 中的 `SidebarTrigger`（防止残留折叠入口）。
- `src/styles/v1.css`：删除 `.v1-shell[data-collapsed]`、`.v1-sidebar-collapse`、`.v1-sidebar-expand`、折叠态 resize 规则，以及 `max-width:1240px` 下自动收成 84px 窄栏、隐藏标签/拖拽的全部桌面 rail 规则。
- 行为：桌面任意宽度（含 1024/1280）始终为展开侧栏；宽度拖拽与持久化仍在；`Cmd+B`/`Ctrl+B` 不再改变布局；≤760 仍为移动抽屉。
- 测试：`tests/ui.spec.ts` 改为断言不存在折叠/展开按钮、无 collapsed 状态、快捷键不改变宽度，并验证 1024 仍展开。

## 2. Recently Added 与 Research Collections 自然五行

只调整行布局，不改卡片位置、尺寸、玻璃材质、圆角、阴影：

- `src/styles/overview.css` 删除 Research Collections 列表的 `justify-content: space-between`。
- Recently Added 列表改为 `flex:0 1 auto`、`justify-content:flex-start`、行 `flex:0 0 auto`；Research Collections 同样不再让行均分高度。
- 不再使用逐行 `flex:1`，不再插入占位行，不再使用 `space-between` 拉伸；五行不足时允许卡片底部留白。
- 1440 实测（Light/Dark 相同）：Recently Added 行高约 48/49px，卡片 606×411；Collections 行高 30px，卡片 428×217。390 宽度下 Recently Added 行高约 66/67px，Collections 36px，来自自然换行，不是拉伸。
- 两个列表仍固定 5 项（`.slice(0, 5)`）。

## 3. Index 与 Research Links 拆分

按确认方案，将原 Overview 底部 `Inbox & research links` 内容拆为两个独立卡片，放在原 footer 的同一网格区域：

- 结构：`.v1-shortcuts` 包裹两个 `section.v1-card`：`.v1-index` 与 `.v1-research-links-card`；两列等宽、间距 18px，不再有分割线式上下堆叠。
- Index：沿用原 Inbox 状态内容（未归类论文数、`paper(s) ... waiting in Inbox`、`Organize Inbox` 按钮），保留原 Inbox 图标与 `library('inbox')` 行为；模块标题改为 `Index`。
- Research Links：模块图标改为 Lucide `AppWindow`；4 项默认两列（ChatGPT / GitHub / 北航邮箱 / AIHOT），全部保留原 URL、`target="_blank"`、`rel="noopener noreferrer"`、可访问名称与键盘焦点。
- 数据驱动：链接改为带稳定 `id` 的 `researchLinks` 数组，渲染只依赖数组；新增第 5、6 项只需增加数据，不需改布局代码。
- 不裁切、不滚动：卡片内部不再使用固定高度裁切链接；5/6 项自然进入第三行；8 项时卡片会随内容增高（1440 实测 176px → 251.56px），页面自然获得纵向滚动，链接无 `scrollWidth > clientWidth` 裁切。
- 尺寸：1440 为 `205×176` + `205×176`（原 footer 428×176）；1920 为 `305×220` + `305×220`；1024/1280 区域变宽时仍左右并排；390 下两个卡片上下堆叠，保持完整内容。

## 4. 按钮体系统一（定向，不全局重写）

新增 `src/styles/controls-v6.css`，仅在既有控件类/页面作用域覆盖，不写全局 `button {}`，不批量重做 shadcn 变体：

- 主操作：`.primary-action`（Resume Reading、Add Paper）统一 16px 圆角；强调色渐变 + 玻璃高光 + 边框/内阴影；hover 轻微上移与增亮，active 收紧，focus 2px accent，disabled 降饱和。
- 次操作：`.glass-pill`（Search、Index 的 Organize Inbox）统一 16px；`--sm` 为 12px；保留 42/46px 等既有高度。
- 图标/工具栏：`.v1-tool-button` 由 9px 改为 12px；默认透明，hover 才出现浅玻璃底与 hairline；active 缩放；focus 2px accent。Reader 顶栏仍是一整个玻璃 dock（244×30 未变），不把每个图标做成独立玻璃球；PDF 工具栏、Context 面板、Paper Details 图标沿用同一类。
- PDF 页码/缩放：`.v1-page-field` 12px、玻璃底、focus-within accent。
- Dropdown/Popover 触发器：Library facets / Paper Details 的 outline trigger 与 `v1-toolbar-facet` 统一 12px 玻璃底、实线边框（去 dashed）、hover/focus；未改菜单内容。
- Paper Details 操作区：`Edit paper` / `Move paper` / `Copy BibTeX` / `Download PDF` / `Delete paper` 由透明 ghost 行改为 34px 高的 12px 玻璃操作行（`section.grid` 内），与 outline 触发器同族；未改顶部仅图标按钮的透明行为。
- 移动端：≤440 的 Add Paper 从 40×46 调整为 44×44（图标按钮），保持可点击面积与视觉一致。
- 状态覆盖：hover / active / focus-visible / disabled；`prefers-reduced-motion` 与 `prefers-reduced-transparency/contrast` 有降级。没有新增 loading 态（现有按钮没有 loading 语义，未伪造）。

## 5. 视觉证据

### 5.1 Overview 整体（Light / Dark）

| Light 1440 | Dark 1440 |
| --- | --- |
| ![Overview Light 1440](after-overview-light-1440.png) | ![Overview Dark 1440](after-overview-dark-1440.png) |

1920：![Overview Light 1920](after-overview-light-1920.png) · ![Overview Dark 1920](after-overview-dark-1920.png)

390：![Overview Light 390](after-overview-light-390.png) · ![Overview Dark 390](after-overview-dark-390.png)

### 5.2 Resume Reading / Add Paper 前后对比

| 控件 | Before | After |
| --- | --- | --- |
| Resume Reading (Light) | ![before resume](before/resume-light.png) | ![after resume](after-resume-light.png) |
| Resume Reading (Dark) | ![before resume dark](before/resume-dark.png) | ![after resume dark](after-resume-dark.png) |
| Add Paper (Light) | ![before add](before/add-paper-light.png) | ![after add](after-add-paper-light.png) |
| Add Paper (Dark) | ![before add dark](before/add-paper-dark.png) | ![after add dark](after-add-paper-dark.png) |

完整操作区：![before page actions](before/page-actions-light-1440.png) → ![after page actions](after-page-actions-light.png)。Hover / focus：![hover](after-page-actions-hover-light.png) · ![focus](after-page-actions-focus-light.png)。

### 5.3 Index / Research Links 拆分前后

| Before（合并） | After（拆分） |
| --- | --- |
| ![before inbox links](before/inbox-links-light-1440.png) | ![after shortcuts](after-shortcuts-light.png) |
| ![before inbox links dark](before/inbox-links-dark-1440.png) | ![after shortcuts dark](after-shortcuts-dark.png) |

### 5.4 Reader 顶部工具栏前后

| Before | After |
| --- | --- |
| ![before reader actions](before/reader-actions-light-1440.png) | ![after reader actions](after-reader-actions-light.png) |
| ![before reader actions dark](before/reader-actions-dark-1440.png) | ![after reader actions dark](after-reader-actions-dark.png) |

PDF 工具栏：![before toolbar](before/reader-toolbar-light-1440.png) → ![after toolbar](after-reader-toolbar-light.png)。Hover：![after toolbar hover](after-reader-actions-hover-light.png)；disabled 页码按钮：![disabled](after-reader-toolbar-disabled-light.png)。

Library/Popover 触发器：![library toolbar](after-library-toolbar-light.png) · ![popover](after-library-popover-light.png)。Paper Details：![paper details](after-paper-details-light.png)。

### 5.5 验证截图

- 1440/1920/390 的 Overview/Reader 截图见 `docs/qa/v6/after-*.png`。
- 390 修改前：`docs/qa/v6/before/overview-{light,dark}-390.png`、`before/reader-{light,dark}-390.png`。

## 6. 测试与检查

- `pnpm check`：通过。
- `pnpm lint`：通过。
- `pnpm test`：4 个测试文件、27 个测试通过。
- `pnpm build:original`：通过。
- `pnpm build`（含 `@robopaper/new-web`）：通过。
- `playwright.design.config.ts` 设计测试：8 passed。
- `tests/home-navigation.spec.ts`：4 passed，1 skipped（原有跳过）。
- 受影响的 `tests/ui.spec.ts` 定向测试：侧栏/筛选/Reader 3 passed；Paper Details 3 passed。
- 响应式检查：1920/1440/1280/1024/768/390，Light/Dark，Overview/Reader/Library 均无横向溢出，`data-state` 始终为 `expanded`；200% 字号下 1440 无横向溢出。1024 侧栏实测 292px 且标签可见，未再自动收成 84px。
- 完整 `pnpm e2e`：Chromium + WebKit，`106 passed`，`12 skipped`（均为原有跳过/环境跳过），`2.8m`，退出码 0。

## 7. 变更文件

源码：
- `src/pages/Overview.tsx`
- `src/components/layout/app-sidebar.tsx`
- `src/components/layout/header.tsx`
- `src/components/ui/sidebar.tsx`
- `src/styles/overview.css`
- `src/styles/v1.css`
- `src/styles/controls-v6.css`（新增，最后导入）
- `src/main.tsx`

测试：
- `tests/design.spec.ts`
- `tests/home-navigation.spec.ts`
- `tests/ui.spec.ts`

本报告与截图：
- `docs/qa/v6/report.md`
- `docs/qa/v6/before/**`
- `docs/qa/v6/after-*.png`

未修改 PDF 渲染/业务逻辑、认证、数据 schema、无关页面；未提交、未推送、未部署。
