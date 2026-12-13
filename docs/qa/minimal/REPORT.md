# RoboPaper UI 重构报告：Linear-inspired Modern Minimal

重构范围：`robopaper.github.io` 的两个 Web 入口——主站（Overview、Library、Reader、Settings 及全局 Shell）和 `/new-web/` 独立研究工作台（Overview、Library、Reader、Graph、Settings 及 Shell）。
设计参考：Linear。技术基线：Modern Web Guidance `2026_12_03-43a3eefc`。
基线提交：`8176b4f`。本报告只描述本次工作树中的改动，未提交、未推送、未部署。

## 1. 原有问题诊断

审计发现视觉系统不是一套设计语言，而是 12 个 CSS 文件叠加出来的多层“液态玻璃”效果，约 635 处玻璃/渐变/阴影相关声明：

- 固定装饰背景照片 + 指针跟随高光 + 多层 `backdrop-filter`（24–28px 模糊）、亮边、内高光、厚重投影。
- 侧栏是 28px 外边距的浮动玻璃胶囊，而不是稳定的应用框架；阅读器工具栏、上下文面板也各自半透明。
- 暖米色/铜橙主色，暗色底为偏蓝黑的 `#0b0e10`，与中性工具型产品不符。
- 圆角失控：卡片/面板 20–28px，控件常见 42px 胶囊；间距、字号、行高缺少统一尺度。
- 玻璃层导致文字对比度不稳定、边框与层级噪声大，PDF 阅读区被装饰挤压。
- 图表、标签、状态仍有大量颜色直出，主题切换时语义不一致。
- `/new-web/` 另有一套 “Aurora Glass / Ethereal Light”：22px backdrop blur、固定极光照片、径向光晕、13px 基础字号和独立的蓝灰/米色 palette，与主站不是同一套视觉语言。

## 2. 新设计系统与 Token

主站新增单一入口 `src/styles/theme.css` + `src/styles/app.css`；`/new-web/` 复用同一组中性/品牌 token 值，作用域为 `apps/new-web/src/styles.css`。所有页面与基础组件只消费语义 token，原始颜色集中在主题文件。

| Token | Light | Dark |
| --- | --- | --- |
| `--background` | `#f6f6f7` | `#0f1011` |
| `--surface` | `#ffffff` | `#161719` |
| `--surface-secondary` | `#f1f2f4` | `#1b1c1f` |
| `--surface-elevated` | `#ffffff` | `#202124` |
| `--text-primary` | `#17181a` | `#f1f2f3` |
| `--text-secondary` | `#5a6068` | `#a7abb2` |
| `--text-tertiary` | `#666d76` | `#838a93` |
| `--border` | `#e3e5e8` | `#2a2c30` |
| `--accent` | `#245044` | `#9fceb9` |
| `--accent-hover` | `#1b3d34` | `#b2dcc9` |
| `--accent-subtle` | `#eef4f1` | `rgb(159 206 185 / .12)` |
| `--accent-text` | `#1f4a3e` | `#b2dcc9` |

- RoboPaper 品牌绿替代铜橙，不引入紫/橙/粉作为新主色；`/new-web/` 同步为 Graphite / Paper 两套中性主题。
- `/new-web/` 的 `nw-` 组件改为实色 surface、1px 边框和 6/8/10/12px 圆角；基础字号 14px，最低辅助字号 11px。
- 圆角尺度：`6 / 8 / 10 / 12 / 14 / full`；卡片与面板 12，控件与导航 8，阅读器字段 6。
- 间距 4/8/12/16/20/24/32/40/48；字号 `12 / 13 / 14 / 15 / 16 / 20 / 24 / 28`，页面标题 `clamp(1.5rem, 1.25rem + .5vw, 1.75rem)`。
- 行高无单位；正文 14px/1.5，辅助 12px/1.5。
- 阴影仅 `--shadow-xs/sm/md/lg` 四级轻量投影；默认 1px 边框，不再用亮边/内高光制造层级。
- `color-scheme` 显式同步（root light、`.dark` dark、JS 解析 system），`meta[name=color-scheme]` 与 `theme-color` 同步。
- Radix dialog/sheet/dropdown/select/popover 统一 elevated surface、1px 边框、12px 圆角。

## 3. 修改页面与文件

- 全局：`src/styles/index.css`、`src/styles/theme.css`、新增 `src/styles/app.css`、`public/boot.css`、`public/theme-init.js`、`index.html`。
- Shell：`src/components/layout/application-shell.tsx`、`app-sidebar.tsx`、`header.tsx`、`src/components/v1/PageHeader.tsx`、新增 `Surface.tsx`。
- Overview：`src/pages/Overview.tsx`——保留五个现有模块/ Bento 信息结构，只重排视觉。
- Library：`src/pages/Library.tsx`——原生表格、可聚焦滚动区域、统计筛选、Collections rail、移动端筛选。
- Reader：`src/pages/Reader.tsx`、`PdfWorkspace.tsx`、`PaperContextPanel.tsx`、`pdfViewerConfig.ts`——单栏/双栏、工具栏、上下文 inspector、沉浸式、标签拖拽与 PDF 会话全部保留。
- Settings：沿用原有连接、主题、侧栏、PDF 偏好、导出区块，统一页面容器、导航和表单密度。
- `/new-web/`：`apps/new-web/src/styles.css`、`App.tsx`、`Overview.tsx`、`SettingsPage.tsx`、`ui.tsx`、`public/theme-init.js`、`index.html`、`Graph.tsx`、`LibraryPage.tsx`；保留 IndexedDB、PDF 缓存、备份、Graph、研究者档案等全部行为。
- Collections / Tags：保持既有信息架构，作为 Library 的 Collections rail 与标签 facets 统一到同一套导航、选中态、标签和表格样式；没有新增或删除入口。
- Primitives：`button`、`badge`、`dialog`、`dropdown-menu`、`select`、`tooltip`、`skeleton`、`column-header`、`Controls`、`Explorer`、`theme-switch`。
- 测试：`tests/design.spec.ts`、`design-radius.spec.ts`、`design-ui-ux.spec.ts`、`design-visual.spec.ts`、新增 `design-responsive.spec.ts`、`design-screens.spec.ts`、更新 `ui.spec.ts` / `home-navigation.spec.ts` / `mock-github.ts` / `spatial-bench.spec.ts`。

删除的玻璃实现：`LiquidGlassSurface.tsx`、`LiquidBackground.tsx`、`v1/Glass.tsx`、`use-glass-lighting.ts`、`use-visual-reveal.ts`，以及 12 个旧样式文件（`glass.css`、`liquid-glass-v5.css`、`materials.css`、`background.css`、`controls-v6.css`、`home.css`、`motion.css`、`overview.css`、`radius.css`、`reader.css`、`refinement.css`、`v1.css`）。`/new-web/` 删除 ambient 图层、LightSurface 指针高光和 `nw-glass` 材质，改为 `nw-surface` 实色组件。

## 4. 移除的玻璃效果与替代

| 旧效果 | 新做法 |
| --- | --- |
| 固定照片背景、指针玻璃高光 | 删除；`.app-background` 静态中性色，无图片请求 |
| `backdrop-filter` / `-webkit-backdrop-filter`（24–28px） | 全部移除；`--surface` / `--surface-elevated` 实色 |
| 28px 浮动侧栏 + 胶囊圆角 | 固定全高侧栏，0 圆角、1px 右边框，桌面 292px，可调 248–380px |
| 半透明 Reader 工具栏 / inspector | 实色 surface + 1px 边框；不再模糊 |
| 20–28px 圆角、42px 胶囊 | 12px 面板、8px 控件、6px 字段；按钮 32/36px 高 |
| 亮边、内高光、多层彩色阴影 | 单层 1px `--border` + `--shadow-xs/sm` |
| 按钮/标签的橙色 hover | 绿色 `--accent-subtle` / `--surface-secondary` |
| EmbedPDF 自带半透明工具栏 | `::part(toolbar)` 覆盖为 elevated surface，阴影收敛 |
| `/new-web/` 的 22px 玻璃 + 极光照片 + 径向光晕 | 全部删除；`nw-surface` 实色 + 1px 边框，背景无图片请求 |
| `/new-web/` 的 LightSurface 指针高光 | 组件简化为静态 surface，无 pointermove 监听 |

保留的透明/图像处理：dialog overlay 的功能性遮罩、PDF 夜间模式反色/暖色处理、PDF 页面缩略图与用户图片；均不参与装饰层级。搜索框的 `bg-muted/25` 属于控件底色，不是玻璃。

## 5. Light / Dark 结果

- Light：`#f6f6f7` 画布、白色卡片、`#e3e5e8` 边框；品牌绿 `#245044`；无渐变、无背景图。
- Dark：分层石墨 `#0f1011` 画布、`#161719` 面板、`#1b1c1f` 次级面、`#202124` 浮层，不是纯黑；边框 `#2a2c30`。
- 实测对比度：light 主文字 17.77、次文字 6.35、三级 5.23、品牌绿文字 9.97、白底绿 9.11；dark 主文字 16.00、次文字 7.78、三级 5.14、品牌绿文字 11.94、surface 上 10.25；输入边框 3.18/3.05，达到 3:1 UI 对比。
- `new-web` 的 Graphite 使用 `#0f1011 / #161719 / #202124`，Paper 使用 `#f6f6f7 / #ffffff`，与主站同源。
- 两套主题下背景图 `none`；主站 `design.spec.ts` 遍历主 DOM 与 PDF shadow DOM，`/new-web/` 的 `new-web.spec.ts` 遍历自身 DOM，均断言无 `backdrop-filter`、无装饰渐变。
- 主题初始化在首屏前读取 `rp:theme`，同步 class、`data-theme`、`color-scheme`、`meta`，减少闪烁；系统主题跟随 `prefers-color-scheme`。

## 6. 响应式结果（真实浏览器）

主站固定浏览器尺寸截图：1280×800、1440×900、1920×1080、2560×1440，Light/Dark 各 19 张，共 38 张。`/new-web/` 另验证 1920、1440、1280、768、390 与 2560，Dark/Light。

| 宽度 | 结果 |
| --- | --- |
| 2560×1440 | 页面内容最大 1600 并居中；Reader 最大 2200；双栏 PDF 正常；无横向溢出 |
| 1920×1080 | 内容 1600；双栏/单栏均正常；PDF 5 页渲染；无溢出 |
| 1440×900 | 页面 1100，侧栏 292；Reader 面板 742 + inspector 346；PDF 舞台 740；Library 表格 836 |
| 1280×800 | 页面 940；Library 隐藏 rail，表格无横向溢出；Reader 保留 inspector；工具栏单行 |
| 1024×900 | 页面 732；侧栏保留；Overview 单列、Library rail/Reader inspector 收起，出现上下文切换按钮 |
| 900×900 | 进入移动框架：侧栏隐藏、顶部固定栏；页面 868，无溢出 |
| 768×900 | Overview 单列，Library 表格进入可聚焦滚动区域，Reader inspector 收起 |
| 390×844 | 固定移动栏 + Sheet 导航；页面 358；PDF 面板高度 712；无横向溢出 |

Reader 宽度：`.v1-reader-body` 使用 `minmax(0, 1fr) var(--reader-details-width)`，分割窗格使用 `minmax(0, 1fr)`；页面容器用 `@container`（`workspace-page` / `library-panel`），并有 1220/1180px 媒体查询回退。PDF 页面不再被固定宽度挤压，按可用空间自适应；超大屏限制在 2200px。

`tests/design-responsive.spec.ts` 覆盖 1024/900/768/390，检查侧栏/移动栏、模块宽度、表格滚动区域、PDF 舞台高度、工具栏溢出、阅读器上下文按钮与移动导航 Sheet，4/4 通过。`/new-web/` 的响应式测试检查 1920/1440/1280/768/390 无横向溢出，并在 2560 实测页面内容限制 1600、居中显示。

## 7. MWG 实际查询、Guide ID 与回退

按要求先读取 Modern Web Guidance skill，用 `pnpm dlx modern-web-guidance@latest`（非 npx）检索并读取 Guide。

实际 12 条查询：

1. `modern CSS layout`
2. `responsive design`
3. `CSS color scheme`
4. `dark mode accessibility`
5. `CSS typography`
6. `accessible navigation`
7. `responsive data table`
8. `keyboard focus management`
9. `reduced motion`
10. `view transitions`
11. `CSS container queries`
12. `web performance`

取得的真实 Guide ID：`css-layout`、`responsive-design`、`color`、`dark-mode`、`dark-mode-toggle`、`typography`、`accessibility`、`motion`、`responsive-table`、`size-aware-styling`、`fluid-scaling`、`performance`、`css`。

落地映射：

- 布局/尺寸感知：`css-layout`、`responsive-design`、`size-aware-styling`、`fluid-scaling` → `@container`、`clamp()`、`minmax()`、可伸缩阅读区。
- 颜色/暗色：`color`、`dark-mode`、`dark-mode-toggle` → 语义 token、`color-scheme`、首屏主题同步、meta 同步。
- 排版：`typography` → 无单位行高、流体标题、正文 14px/1.5。
- 可访问性：`accessibility`、`responsive-table`、`motion` → 语义表格/可聚焦命名区域、Radix 焦点管理、可见 focus ring、针对性 reduced-motion（不使用全局 `0.01ms`）。
- 性能：`performance` → 静态背景、无模糊层、无布局动画、PDF 懒加载策略保持不变。
- `view transitions`：查询未返回独立 Guide ID；本次未引入 View Transition API，避免在 Hash 路由与 PDF 重挂载场景引入额外回归，改用普通 CSS transition 作为回退。
- 容器查询回退：不支持 `@container` 的浏览器使用 1220/1180px 媒体查询，保持相同折叠行为。
- `toSorted`：按 `js/copying-array-methods` 建议替换主站 4 条、`/new-web/` 2 条 flagged 位置，并顺带将 `recentPapers` 的排序也改为 `toSorted`；现代浏览器基线支持，无 polyfill。

## 8. Legacy scan 结果

命令：

```sh
pnpm dlx modern-web-guidance@latest legacy-scan . --json
```

- 重构前：125 个文件，11 条 findings，19 个 docs/tests 跳过。
- 重构后：**1 条 finding**（`totalFindings: 1`），扫描退出码 0。

已修复 10 条：`src/components/PdfWorkspace.tsx` 的 IME Enter（`isComposing` / `keyCode 229`）、主站与 `/new-web/` 两处 theme-init 的 meta/color-scheme 同步、`apps/new-web/src/App.tsx` 的深色切换同步、主站 4 条与 `/new-web/` 2 条 `toSorted` 建议（另将 `recentPapers` 一并改为 `toSorted`）。

唯一剩余：

1. `src/pages/Settings.tsx:76` — PAT 是 GitHub API token，不是账户密码；`autocomplete="off"` 是正确行为，属于 MWG `dropWhen` 的 “API keys/tokens / external service” 例外。若改成 `current-password` 会诱导密码管理器保存 PAT，反而降低安全性。

主站与 `/new-web/` 均已无 IME、theme-init、toSorted finding；没有静默跳过。

## 9. 构建、Lint、类型、单元与回归结果

| 检查 | 结果 |
| --- | --- |
| `pnpm lint` | 通过，0 error / 0 warning |
| `pnpm check` | 通过，`tsc --noEmit` 无输出 |
| `pnpm test` | 41/41 通过（5 个文件） |
| `/new-web/` Chromium | 6/6 通过 |
| `/new-web/` WebKit | 6/6 通过 |
| `/new-web/` production build preview | Chromium 6/6 通过 |
| `pnpm build` | 通过（原站 + new-web）；仅有依赖的 `use client` module-level directive 警告，无构建错误 |
| 设计回归 14 项 | 14/14 通过 |
| 截图矩阵 38 项 | 38/38 通过 |
| 主站标准回归 Chromium | 54 通过 / 5 跳过 |
| 主站标准回归 WebKit | 52 通过 / 7 跳过 |
| MWG legacy scan | 退出码 0；1 条 PAT 例外见第 8 节 |

最终标准回归（`tests/ui.spec.ts` + `tests/home-navigation.spec.ts`）记录：

- Chromium：54 passed / 5 skipped（59 total，退出码 0）
- WebKit：52 passed / 7 skipped（59 total，退出码 0）

## 10. Before / After 截图

Before（基线，16 张，1440 与 2560）：

- `docs/qa/minimal/before/light-overview-1440.png`
- `docs/qa/minimal/before/light-overview-2560.png`
- `docs/qa/minimal/before/light-library-1440.png`
- `docs/qa/minimal/before/light-reader-single-1440.png`
- `docs/qa/minimal/before/light-settings-1440.png`
- `docs/qa/minimal/before/dark-overview-1440.png`
- `docs/qa/minimal/before/dark-overview-2560.png`
- `docs/qa/minimal/before/dark-library-1440.png`
- `docs/qa/minimal/before/dark-reader-single-1440.png`
- `docs/qa/minimal/before/dark-settings-1440.png`
- 完整目录：`docs/qa/minimal/before/`

After（38 张，4 尺寸 × 2 主题 × 4 页面 + 6 张 split）：

- `docs/qa/minimal/after/light/overview-1440x900.png`
- `docs/qa/minimal/after/light/library-1440x900.png`
- `docs/qa/minimal/after/light/reader-1440x900.png`
- `docs/qa/minimal/after/light/settings-1440x900.png`
- `docs/qa/minimal/after/dark/overview-1440x900.png`
- `docs/qa/minimal/after/dark/library-1440x900.png`
- `docs/qa/minimal/after/dark/reader-1440x900.png`
- `docs/qa/minimal/after/dark/settings-1440x900.png`
- `docs/qa/minimal/after/light/reader-split-1440x900.png`
- `docs/qa/minimal/after/dark/reader-split-1440x900.png`
- 其他尺寸：`overview|library|reader|settings-{1280x800,1920x1080,2560x1440}.png`
- 完整目录：`docs/qa/minimal/after/`

`/new-web/` Before（6 张）：`docs/qa/minimal/new-web-before/chromium-{overview-dark,overview-light,library,reader,settings,graph}.png`

`/new-web/` After（13 张）：`docs/qa/minimal/new-web-after/chromium-{overview-dark,overview-light,library,reader,reader-light,settings,graph,1440,1920,1280,768,390,2560}.png`

## 11. 未解决 / 风险

- PAT 的 autocomplete finding 按安全语义保留为唯一例外，详见第 8 节。
- Overview 的 CLS 实测 0.0287（字体 swap 引起，低于 0.1 的“良好”阈值），未强行改成 `font-display: block` 以免首屏文字不可见。
- `/new-web/` 的 PDF 测试改用阅读区滚轮驱动页码（native toolbar 在当前 EmbedPDF 3.4 中把 pager 收起），仍然验证 IndexedDB 进度持久化；没有改业务逻辑。
- 设计截图与回归使用 Playwright Chromium/WebKit；未在生产 GitHub Pages 上部署验证（未获授权）。
- PDF 夜间模式的反色/暖色属于阅读内容处理，不在“移除玻璃”的范围；原生 PDF 工具栏通过 `::part` 改为实色，但第三方 viewer 内部仍可能有其自身的轻量过渡。
- 默认主题仍为 dark（保留既有产品行为），未改成 system 默认。

