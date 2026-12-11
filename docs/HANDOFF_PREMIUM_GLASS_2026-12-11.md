> 状态（2026-12-11）：本交接单的未完成项已完成，并在其基础上按用户要求改为 Linear 风格。最终实现、截图、测试与部署结果见 [Linear 重设计实施报告](LINEAR_REDESIGN_REPORT_2026-12-11.md)。本文件保留为历史需求记录。

# RoboPaper 开发交接 — 2026-12-11

> 当前任务未完成。用户要求交接给其他 agent。请保留现有未提交改动，先处理最新纠正，再继续测试、完善文档和部署。**本轮 Premium Glass 改动尚未提交、尚未 push、尚未上线。**

## 1. 用户最新要求：优先于此前方案

用户的最新原话：

> 左侧这个导航栏不对啊，应该是分为展开和折叠两种状态，不应该左侧黑边和导航栏一起存在！！！另外这个界面透明度不够，背景图也没换一个更炫酷的图，并且液态玻璃和边缘反光这些特效也没有。背景与内容融合、背景毛玻璃、背景液态玻璃这些都可以上。液态玻璃面板效果没做出来，是不是引擎或者库没弄对，这部分偷工减料了！！！！！

必须落实的纠正：

1. **导航展开/折叠互斥**：展开时仅显示完整文字导航；折叠时仅显示窄图标栏。当前“黑色 Icon Rail + 文字菜单同时常驻”的实现不被接受，不要继续把它当作正确设计。
2. **增强可见的玻璃质感**：用户认为当前过于实心、像灰白卡片，透景、背景模糊、液态边缘、边缘反光都不明显。需要实际重做材质与层次，不能只改描述或解释已有 blur。
3. **更换更有表现力的背景图**：当前只使用 CSS 冷灰渐变，没有换新图片。用户明确不满意，希望背景与内容融合，可使用背景毛玻璃/液态玻璃。
4. 依然要保证正文/PDF 可读、交互顺畅、浏览器兼容和低性能/减少动态效果降级。

上一 agent 已回复会按以上三点修正，**但尚未动手实施这些最新纠正**。没有生成新背景图，没有调用 image generation；只读取了 imagegen skill。不要误以为这些内容已经完成。

## 2. 工作区、线上与保护范围

- 项目：`/Users/RoboHyperX/Project/PaperWeb/robopaper.github.io`
- 工作目录上层：`/Users/RoboHyperX/Project/PaperWeb`
- 远程：`https://github.com/RoboPaper/robopaper.github.io.git`
- 分支：`main`
- 当前 HEAD：`0b9e956c0c3f78760150ab274037bfaedfea9d7a`
- 线上：`https://robopaper.github.io/`
- 当前线上仍是上一次已部署的深海蓝绿色 Liquid Glass 版本；本轮灰白 Premium 版仅在本地工作区和预览中。
- HEAD 提交 `0b9e956` 的 Pages 部署之前已核验成功，run `48761884029`。
- **相邻 `/Users/RoboHyperX/Project/PaperWeb/paper-library` 是私有资料仓库，不要读取、导入、复制或发布其中真实资料。**之前只检查了 git status，干净。
- 原站 `src/services/`、`src/app/workspace.tsx`、数据 schema、`package.json`、`pnpm-lock.yaml`、独立 `apps/new-web/` 和研究数据未改动。
- 不要改动真实论文标题、作者、摘要、元数据、PDF 路径、链接或数据协议。
- 用户之前已授权测试后 push GitHub、部署 Pages；目前交接请求只要求写交接文档，因此上一 agent 停止继续改产品，也没有提交这份未完成实现。

工作区有大量未提交修改，均为本轮开发内容，**请勿 reset/checkout 整个仓库，也不要假设未跟踪文件可以删**。

## 3. 需求文件与技能

本轮完整任务书：

`/Users/RoboHyperX/.codex/attachments/d1db46f4-bdae-4802-a17b-eb0a6e6d285c/已粘贴的文本.txt`

主题：Premium Glassmorphism UI Redesign，包含完整审查、可拖拽侧栏、灰白玻璃、珊瑚橙强调色、宽松 Editorial 卡片、全站一致、性能/无障碍/响应式、截图/报告/部署。

任务书提出的“固定 Icon Rail + 旁边菜单”建议已被用户最新消息纠正，请遵从最新要求，不能拿旧文档为当前并排黑边布局辩护。

可参考此前完整任务：

`/Users/RoboHyperX/.codex/attachments/aa426162-4d06-489b-bb5c-2f5c5e34922b/已粘贴的文本.txt`

已安装并使用 apple-design：

`/Users/RoboHyperX/.codex/skills/apple-design/SKILL.md`

已读取相关材料/布局/动效等参考。将 Apple 的原则转成 Web 实现，不能把 CSS/SVG 声称为原生 macOS 系统材质。此前文档引用见 `docs/UNIFIED_LIQUID_GLASS_REPORT.md`，那是上一轮报告，**不是本轮完成报告**。

如需新背景图片，可使用 imagegen skill：

`/Users/RoboHyperX/.codex/skills/.system/imagegen/SKILL.md`

当前尚未生成图片。优先内置 `image_gen`，无需 API key；生成后检查效果，将最终文件复制进项目资源目录。不要只把代码指向技能默认生成目录。保留旧背景原文件，新建版本文件更便于回退；不要用生成图伪造论文封面或实验结果。

本轮任务书提到三张参考图和概念图，但本轮附件仅为文本，没有获得对应新图片文件；已按文字设计方向实施初稿。不要声称逐张复刻了未提供的图。

## 4. 实际架构

React 19 / TypeScript 5.9 / Vite 8 / Tailwind 4 / Radix-Shadcn / TanStack Table / Fuse / EmbedPDF-PDFium 3.4。没有新增 UI、动画或 3D 依赖。

| 区域 | 文件 / 路由 |
| --- | --- |
| 入口与 hash router | `src/main.tsx` |
| 共享 Shell | `src/components/layout/application-shell.tsx` |
| 导航 | `src/components/layout/app-sidebar.tsx`、`src/components/ui/sidebar.tsx`、`src/components/Explorer.tsx` |
| 首页 | `src/pages/Overview.tsx`，`/` / `#/overview` / `#/` |
| 论文管理 | `src/pages/Library.tsx`，`#/library` |
| 阅读 | `src/pages/Reader.tsx`，`#/reader` / `#/reader/:id` |
| 设置 | `src/pages/Settings.tsx`，`#/settings` / `#/settings/:section` |
| 详情 | `src/components/Inspector.tsx`，Reader 的 Info / Details |
| 偏好 | `src/app/preferences.ts`，`rp:` localStorage + 自定义同步事件 |
| 数据与同步 | `src/app/workspace.tsx`、`src/services/`，本轮未改 |
| 独立新版 | `apps/new-web/`，部署于 `/new-web/`，不要混入原站样式 |

Library / Reader / Settings / LibraryDialog 已按需加载。完整构建必须 `pnpm build`，同时产出原站和 `dist/new-web`；只运行 `build:original` 会清空组合输出，最终部署前必须重新组合构建。

原站没有论文封面/视频字段，目前卡片采用真实论文的排版展示，未新增虚构图片，不会为了缩略图自动下载所有私有 PDF。

## 5. 本轮已实现，但还需迭代的内容

### 5.1 导航与拖拽

- 新增 `src/components/layout/navigation-size.ts`：菜单宽度默认 248、最小 190、最大 360；图标栏常量 72。
- 重写 `src/components/layout/sidebar-resize.tsx`：Pointer Capture、rAF 合并、拖拽期间只写 CSS 变量，完成后才保存偏好；方向键 16px、Shift 48px、Home/End、双击复位；blur、resize、visibility、cancel/lost capture 清理。
- 偏好继续使用 `rp:library-width`、`rp:library-open`，异常宽度回退。
- `ApplicationShell` 对 768–1099px 自动收起，但允许用户在该窗口宽度临时展开；不覆盖宽屏保存的展开偏好。手机继续 Radix Drawer。
- **当前错误结构**：`AppSidebar` 内无条件挂载 IconRail，旁边是 `.navigation-panel`；`navigation.css` 用两列 grid 同时显示。需要按用户最新要求改成互斥状态。
- 当前 `--sidebar-width` 为 `菜单 + rail + 2*gutter`。修正互斥后必须同步修改该计算、gap/container 宽度和拖拽几何，展开态不能继续留出 rail 空位。

### 5.2 论文卡片与首页

- 新增 `src/components/PaperCard.tsx`，含 `PaperCard` 和 `PaperResources`，使用原工作区的打开、菜单、BibTeX/下载等已有操作。
- Library 新增 Cards，首次访问默认 Cards；原 Table / Folders 保留，已有 `rp:overview-view` 偏好保留。
- **Cards 直接使用同一个 TanStack table 的 rows**，搜索、facets、排序、分页、选择、batch 与 Table 共用，不是另起一套数据处理。
- 默认大卡片：完整作者、标题、会议/年份、三行摘要预览、状态/标签、PDF/外链与操作菜单。
- `papers.css` 按实际内容容器宽度配置单/双/三列。
- 首页新增大搜索入口，继续阅读增加出版信息和真实摘要；最近论文改为四张大卡片；六个 Collection、Inbox、常用链接保留。
- **已知未补齐**：Cards 上显示 Compact 按钮，但尚未把 `compact` 传入 PaperCard，导致卡片视图中该按钮无视觉效果。应补齐，不能留下无效控件。

### 5.3 当前视觉状态

- 冷灰色背景、乳白表面、珊瑚橙主操作；主面板圆角 30px，卡片 24px，普通分组 20px，输入 16px，按钮 14px，页面间距较宽松。
- 新访客默认 Light，已存 Dark / System 继续生效；`theme-init.js` 与 ThemeProvider 均已改。
- 本轮 meta theme-color：Light `#D5D7DA`、Dark `#252B32`。
- 删除旧 `LiquidBackground.tsx` / `use-glass-lighting.ts`；新增 `WorkspaceBackground.tsx` / `use-visual-environment.ts`。
- 当前只有淡冷灰渐变及微弱环境色，不再有粒子/网格/鼠标跟随/Tilt；这部分按前一份任务书做了收敛，**但现在用户明确要求更强的背景融合和液态玻璃，需要重新设计**。
- `materials.css` 中 Primary 22px blur、内容表面约 .62、卡片约 .68 的白色填充；因为后方环境过于均匀、层层盖白，实际看起来仍偏实心。这是需要修复的视觉问题。
- 已有 `LiquidGlassSurface.tsx` 和 `glass.css` 的小面积 SVG 边缘折射仍在，主要用于 Reader 小控件；不要把“有这一组件”当成已满足全局面板液态材质。
- 发现 Radix asChild 会将按钮 data-slot 覆盖为 popover-trigger，因此 filters 样式已改为按 `[aria-label$=" filter"]` 匹配，避免 Pills 样式失效。
- **已知细节**：首页搜索按钮的 56px 高度可能被后加载的 `.research-shell .global-search {height:40px}` 覆盖；需检查并正确提高首页规则优先级/缩小 Header 规则范围。

## 6. 当前修改文件

已修改跟踪文件：

```text
.gitignore
index.html
public/boot.css
public/theme-init.js
src/components/layout/app-sidebar.tsx
src/components/layout/application-shell.tsx
src/components/layout/sidebar-resize.tsx
src/components/theme-switch.tsx
src/context/theme-provider.tsx
src/main.tsx
src/pages/Library.tsx
src/pages/Overview.tsx
src/styles/background.css
src/styles/home.css
src/styles/index.css
src/styles/materials.css
src/styles/motion.css
src/styles/refinement.css
src/styles/theme.css
tests/home-navigation.spec.ts
tests/ui.spec.ts
tests/visual-system.spec.ts
```

已删除旧文件：

```text
src/components/background/LiquidBackground.tsx
src/hooks/use-glass-lighting.ts
```

新增未跟踪文件/目录：

```text
src/components/PaperCard.tsx
src/components/background/WorkspaceBackground.tsx
src/components/layout/icon-rail.tsx
src/components/layout/navigation-size.ts
src/hooks/use-visual-environment.ts
src/styles/navigation.css
src/styles/papers.css
playwright.premium.config.ts
tests/premium-glass.spec.ts
docs/qa/premium-glass/
本交接文档
```

`git diff --stat` 不包含未跟踪文件，因此不能据此判断全部改动量。当前未发现其他人的并发改动；后续仍应先重新检查 git status。

## 7. 测试的真实状态

### 修改前基线

- 本轮改造前的 build / lint 通过。
- 在原始 HEAD `0b9e956` 的实际构建上记录了四页面、两主题共八张 Chromium 截图。
- 三次 Lighthouse 基线均为 Performance 100 / Accessibility 100 / Best Practices 96 / SEO 100。
- PDF 基线为两个 120 页、各含 8MiB 附件的合成 PDF：首次栅格约 1531ms，滚动帧间隔中位数 16.7ms、P95 16.8ms，>32ms 为 5/149。

### 当前实现检查

- 本轮 `pnpm check`、`pnpm lint`、组合 `pnpm build` 曾通过。之后主要是测试断言的小修改，最终仍须重新运行。
- 最新三浏览器 Premium 测试：**18 项中 17 通过、1 失败**。
- Chromium：6/6 通过；Firefox：6/6 通过；WebKit：5/6 通过。
- 失败：七种宽度响应式测试，期待 2 列、实际 1 列，位于 `tests/premium-glass.spec.ts:264`。尚未定位具体窗口宽度/容器时序，不能直接改成宽松断言掩盖问题。应记录实际容器宽度，检查 CSS 容器查询与导航宽度过渡，确认真实布局正确后修测试或实现。
- 该失败导致链式命令提前退出，**本轮完整原站 E2E 未开始执行**。
- 修改后的 `tests/visual-system.spec.ts` 尚未完整复跑。
- 本轮未复跑独立 New Web 回归，未跑最终 after Lighthouse、after PDF benchmark，也未重新完成 Token 对比度专项。
- 上一轮报告里的“106 项回归、27 项单测”等成绩属于上一次提交，不能当作本轮已通过。

测试用的 GitHub API / PDF 为合成夹具，不连接真实私有库。

### 日志与截图

```text
/tmp/rp-premium-baseline-lint.log
/tmp/rp-premium-baseline-build.log
/tmp/rp-premium-baseline-browser.log
/tmp/rp-premium-lighthouse-before-1.json
/tmp/rp-premium-lighthouse-before-2.json
/tmp/rp-premium-lighthouse-before-3.json
/tmp/rp-premium-pdf-before/metrics-before-chromium.json
/tmp/rp-premium-check.log
/tmp/rp-premium-lint.log
/tmp/rp-premium-build.log
/tmp/rp-premium-browsers.log        # 最新 17 passed / 1 failed，以此为准
/tmp/rp-premium-render.log          # 较早运行，含已修的连接状态隐藏断言失败
test-results-premium/              # 失败上下文，已 gitignore
docs/qa/premium-glass/             # 约 103 个实际截图/小 JSON，当前设计不是最终验收版
```

重要截图：

- `docs/qa/premium-glass/before-chromium-light-overview.png`
- `docs/qa/premium-glass/before-chromium-light-library.png`
- `docs/qa/premium-glass/before-chromium-light-reader.png`
- `docs/qa/premium-glass/after-chromium-light-overview.png`
- `docs/qa/premium-glass/after-chromium-light-library.png`
- `docs/qa/premium-glass/after-chromium-light-reader.png`
- `docs/qa/premium-glass/after-chromium-light-reading.png`
- `docs/qa/premium-glass/after-chromium-dark-overview.png`
- `docs/qa/premium-glass/after-chromium-390-overview.png`

Reader 截图需等待 `.pdf-loading` 数量为 0；仅看到 img[src] 并不保证阅读相机恢复完成。已给 Premium 截图测试补上此等待，避免把加载中截图当完成图。

## 8. 运行环境与命令

工作机原有 Node 的部分原生模块出现过 macOS Team ID 加载问题。当前可用的临时独立 Node：

```sh
export PATH=/tmp/robopaper-bin:/tmp/node-v24.16.0-darwin-arm64/bin:$PATH
```

`/tmp/robopaper-bin/pnpm` 是临时 shim，用该 Node 启动 pnpm 11.25.0，并关闭机器包管理器版本切换。不要把这些机器绝对路径写入项目 package.json。

本地生产预览在交接时仍运行：

- `http://127.0.0.1:4173`
- PID `78138`，对应之前的 exec session `16023`。
- 命令：`/tmp/node-v24.16.0-darwin-arm64/bin/node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort`
- 预览读取 `dist`，源文件改动后要 build 才能看到变化。
- 如果新 agent 无法复用旧 tool session，可先用 `lsof -nP -iTCP:4173 -sTCP:LISTEN` 检查；不要误杀其他用户服务。

复跑示例：

```sh
cd /Users/RoboHyperX/Project/PaperWeb/robopaper.github.io
export PATH=/tmp/robopaper-bin:/tmp/node-v24.16.0-darwin-arm64/bin:$PATH
pnpm check
pnpm lint
pnpm test
pnpm build
ROBOPAPER_BASE_URL=http://127.0.0.1:4173 ROBOPAPER_FIREFOX=1 pnpm exec playwright test --config playwright.premium.config.ts
ROBOPAPER_BASE_URL=http://127.0.0.1:4173 pnpm e2e
ROBOPAPER_BASE_URL=http://127.0.0.1:4173 ROBOPAPER_FIREFOX=1 pnpm exec playwright test --config playwright.visual.config.ts
ROBOPAPER_BASE_URL=http://127.0.0.1:4173 ROBOPAPER_SCREENSHOTS=docs/qa/premium-glass pnpm exec playwright test --project chromium --grep 'audits Liquid Glass themes'
ROBOPAPER_BASE_URL=http://127.0.0.1:4173 ROBOPAPER_FIREFOX=1 pnpm exec playwright test --project firefox --grep 'renders solid materials under native Firefox forced colors'
ROBOPAPER_BASE_URL=http://127.0.0.1:4173 ROBOPAPER_SPATIAL_BENCH=1 ROBOPAPER_SCREENSHOTS=/tmp/rp-premium-pdf-after ROBOPAPER_BENCH_LABEL=after pnpm exec playwright test --project chromium --workers=1
ROBOPAPER_NEW_WEB_URL=http://127.0.0.1:4173 pnpm exec playwright test --config playwright.new-web.config.ts --project chromium
```

已有 preview 时设置上述 URL，避免 Vite 预览实例/端口冲突。

Lighthouse 通过临时 `pnpm dlx lighthouse@13.8.0`，没有添加项目依赖：

```sh
export CHROME_PATH='/Users/RoboHyperX/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
pnpm dlx lighthouse@13.8.0 http://127.0.0.1:4173/ --preset=desktop --only-categories=performance,accessibility,best-practices,seo --throttling-method=provided --chrome-flags='--headless --no-sandbox' --output=json --output-path=/tmp/rp-premium-lighthouse-after-1.json --quiet
```

after 同参数串行测三次，不能与编译/其他浏览器压测同时运行。不声称本地 Lighthouse 就是真实 INP/线上 CWV。

本轮测试更新了旧的视觉断言（主题色、30px 面板、背景、无鼠标跟随）。旧功能 E2E 通过显式设置 `rp:overview-view=table` 继续覆盖 Table，新的 Premium 测试另行覆盖默认 Cards。用户最新要求导航互斥后，需要相应更新错误的“rail 始终可见”断言，而不是机械追求旧测试通过。

## 9. 接手后建议顺序

1. 读本交接和完整任务书，重新检查 git status。不要推送当前草稿。
2. **先修用户最新指出的导航互斥**，同时修宽度计算、拖拽、收起恢复和响应式；截图确认展开态没有黑色 rail 并排出现，折叠态没有隐藏菜单的空白占位。
3. 制作/选用新的高质量背景图，保留旧文件；增强可见的背景透景、适度模糊、面板边缘厚度/高光/反光。检查主面板、子卡片、Header 是否叠加过多白色遮罩。用截图证明效果，不要只调整 blur 数值就宣布完成。
4. 长正文/PDF 保持稳定阅读表面，浮动导航/菜单可更透明；复杂折射采用兼容降级，不必盲目更换引擎或增加重依赖。
5. 补齐 Cards 的 Compact，检查首页搜索高度、选择态、长标题/摘要、手机菜单和浮层滚动。
6. 定位 WebKit 列数失败。运行 Premium 三引擎和全部既有回归；修真实问题，不降低有意义的断言。
7. 最终构建后再跑三次 Lighthouse、PDF benchmark、对比度与资源检查；与本轮 before 基线对比。
8. 更新 `docs/UI_DESIGN_SYSTEM.md` 并新写本轮实施报告，记录最终规则、文件、截图、性能、测试结果和剩余限制。当前设计规范仍主要描述上次深海蓝版本，不能当成本轮最新规范。
9. 检查独立 New Web 未被影响。New Web 测试会重写其历史截图，若仅为测试生成的变化应恢复，避免混进原站视觉提交。
10. 测试通过后按用户既有授权 commit / push，并实际核验 Pages 和生产页面。

公开 GitHub Actions API 之前遇到过未认证限流；可改读公开 Actions 网页的运行状态。生产构建在不同平台的 Vite chunk hash 可能不同，不要仅用本机 dist 的精确 hash 判定线上未更新；结合提交对应部署状态和实际新 UI/资源内容核验。

## 10. 给下一位 agent 的简短启动指令

> 请完整阅读 `/Users/RoboHyperX/Project/PaperWeb/robopaper.github.io/docs/HANDOFF_PREMIUM_GLASS_2026-12-11.md`，在现有未提交改动基础上继续。优先修正导航展开/折叠互斥，不能让黑色图标栏与完整菜单同时出现；重做更明显的背景融合、液态玻璃和边缘反光，并更换有表现力的背景图。保留全部论文、数据、路由和操作，完成真实浏览器截图、功能与性能验收后，再提交推送 GitHub。当前实现尚未完成，不要直接发布草稿。
