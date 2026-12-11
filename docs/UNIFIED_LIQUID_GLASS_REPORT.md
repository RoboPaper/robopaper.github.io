# Unified Liquid Glass 视觉系统实施报告

日期：2026-12-11。范围：原站 `/` 的 Overview、Library、Reader、Settings 和共用控件。基线提交：`5d5d2c9dc48ded87e19ba2c238b30e9e96dbd6ce`。独立 `/new-web/` 保持原实现，验证其组合构建与浏览器回归。

## 1. 架构、内容与功能审查

原站是 React 19 / TypeScript / Vite 8 单页应用，使用 Tailwind 4、现有 Radix/Shadcn、TanStack Table、Fuse 搜索与 EmbedPDF/PDFium。`main.tsx` 解析 hash，`ApplicationShell` 提供共用导航，`WorkspaceProvider` 管理个人库和 GitHub 同步。原有 CSS 已分为 theme、refinement、motion、glass、reader、home，适合通过 Token 和共享样式升级；没有更换技术栈或增加动画框架。

| 路由 / 功能 | 现有结构与保留范围 |
| --- | --- |
| `/`、`#/overview`、`#/` | Overview：继续阅读、阅读统计、最多六个自然排序 Collection、最近论文、Inbox、常用链接 |
| `#/library` | 原 Table / Folders、搜索、分类/标签/状态/年份/重要性筛选、排序、分页、列偏好、批量管理 |
| `#/reader`、`#/reader/:id` | 单双栏、多文档缓存、页签拖拽、阅读位置/缩放、沉浸模式、目录/缩略图常驻、原生文本选择/搜索、主题跟随 |
| `#/settings`、`#/settings/:section` | 连接、断开、已有设置及错误/空状态 |
| 全局浮层 | 搜索、Add paper / Import、arXiv 多行导入、PDF 上传、编辑、移动、删除、菜单和提示 |
| 论文详情 | 完整标题/作者/年份/会议/摘要、已有链接、BibTeX、PDF 下载、元数据编辑和既有 Notes 行为 |
| 数据与资源 | 原 `Paper / Library` schema、`category_ids`、GitHub API、arXiv 服务、私有 PDF 路径及持久化协议保持原样 |

没有修改 `src/services/`、`src/app/workspace.tsx`、数据模型、私有库内容、锁文件或 PDF 缓存/虚拟化。测试只操作隔离的合成 GitHub API 与 PDF；截图中的论文是测试夹具，不会进入生产库。未读取或复制相邻私有仓库的数据。既有外链直接使用原 `paper.links`；原站没有论文封面、实验视频、Dataset 独立字段，因此没有为了装饰补造这些内容。

原 Logo、Inter WOFF2、背景 JPG 和阅读资源保留。品牌图片明确宽高，现有 JPG 仍只请求一次；没有新远程素材或字体。没有新增 Footer 或改变导航层级。

## 2. 设计方案与 Token

设计主张：深海蓝绿色空间承载稳定、清晰的科研内容，功能层以细边缘、高光和适度磨砂形成深度，正文保持高不透明度。继续采用原有面板布局、信息密度、侧栏和紧凑 Reader，保留明暗与 System 偏好。

| Token | Dark | Light |
| --- | --- | --- |
| `--space-base` / `--workspace` | `#071A20` | `#E7F1ED` |
| `--background` / `--card` | `#071A20` / `#0B252C` | `#EEF5F1` / `#F5FBF7` |
| `--foreground` | `#EAF3F1` | `#193832` |
| `--muted-foreground` | `#9BB2B1` | `#4F6C65` |
| `--primary` / 主按钮文字 | `#72CBBE` / `#082923` | `#2F6F68` / `#FFFFFF` |
| Primary fill | rgba(10,35,42,.72) | rgba(239,248,243,.80) |
| Secondary fill | rgba(11,37,44,.95) | rgba(248,252,250,.94) |
| Subtle fill | rgba(114,203,190,.065) | rgba(47,111,104,.055) |

沿用 4/8/12/16/24/32px 间距；细部圆角 4/6/8/12px、控件 10px、主面板 18px、浮层 20px，避免本次视觉升级改变既有窗口几何。边框 1px，使用低透明度双层阴影。Lucide 16px / 1.75 描边；系统字体优先，同源 Inter 继续 swap，正文 16/24、控件 14/20、元数据 12/16。

实测 Token 对比度，Dark / Light：正文 **14.13 / 12.11**，次要文字 **7.14 / 5.46**，主按钮 **8.14 / 5.84**，均超过 4.5:1。这里测量的是语义色对，不代表认证每个透明像素或自定义标签色；完整浏览器结果见 [对比度审计](qa/unified-liquid-glass/liquid-audit/audit.json)。

使用已安装的 apple-design skill：`liquid-glass.md › The two layers` 区分内容与功能层，`› Core rules` 提醒 “Use Liquid Glass effects sparingly.” 本项目据此把折射留给小型 Reader 控件，表格和长正文不加滤镜。色值、Aurora、三档分级与动效幅度属于本产品的 Web 实现选择，不宣称是原生系统材质。完整维护规范见 [UI_DESIGN_SYSTEM.md](UI_DESIGN_SYSTEM.md)。

## 3. 单实例 Dynamic Liquid Space

`LiquidBackground` 只在共用 Shell 挂载一次，背景位于内容后，`aria-hidden`、`pointer-events:none`、fixed + overflow hidden，不增加布局高度或横向滚动。

1. Base：深海蓝色/浅薄荷中性底，原 JPG 在 94% / 95% 遮罩下作极弱纹理。
2. Aurora：两个径向渐变，固定 36px 模糊，38s / 51s 不同方向的交替 transform，避免循环末端跳回。
3. Grid：72px 极细低透明网格，径向 mask，不覆盖正文。
4. Particles：六个微弱光点共用一个 CSS 元素，63s 缓慢位移，不运行 Canvas 粒子循环。
5. Pointer：440px 局部径向光晕平面，最多一个待处理 rAF。光斑横向 ±6px、纵向 ±4px，滚动额外视差 ≤8px。

动态项仅 transform / opacity；没有逐帧滤镜变化、WebGL、Three.js、视频背景或 React setState 循环。指针几何只在进入表面时测量，滚动后清除缓存；移出平滑恢复，监听和待执行帧在卸载时释放。

降级使用独立的 `data-visual-quality` 与 `data-visual-motion`：触控、窄窗口、saveData、CPU ≤4 或 deviceMemory ≤4GB 关闭指针、粒子、复杂折射，保留静态渐变；手机只留一个低模糊光斑。Reader 暂停背景运动，隐藏标签页取消待处理帧并移除 Pointer 监听。减少动态效果关闭所有非必要动画；减少透明度、高对比和强制配色使用实色。硬件信息缺失时依靠媒体查询和浏览器能力回退。

## 4. Liquid Glass 材质

`materials.css` 集中映射三层材质，复用 Button / Input / Dialog / Popover / Badge 等基础组件，不增加平行的 GlassButton 系统。

- **Primary**：导航、Header 和重要浮层，20px blur / 125% saturation、1px 细边缘、顶部内高光与柔和阴影；浮层使用更高不透明度，保持菜单/输入文字稳定。
- **Secondary**：已有首页卡片、统计与内容容器；94–95% 填充，不逐卡使用 backdrop-filter。完整标题与作者允许换行。
- **Subtle**：小标签、输入与筛选 Pills，无模糊。筛选选中保留原状态/计数，并增加统一边缘与底色；不依赖颜色单独传递含义。

沿用 `LiquidGlassSurface` 的静态边缘 SVG 位移，仅在适合的桌面 Chromium 小面积控件启用；最大 320×100px，尺寸变化时才生成位移图，正文和图标是独立前景层。WebKit / Firefox 使用 CSS Glass，Firefox Reader 延续实色导航/工具栏避免滚动重绘；低性能、触控、窄窗口和辅助偏好关闭复杂折射。不支持 backdrop-filter 时浮层仍有实色背景和完整内容。

## 5. 动画系统

统一 Fast 150ms、Normal 250ms、Smooth 450ms、Reveal 600ms、Route 280ms，沿用自然 ease-out 曲线。标题、副标题与搜索轻微错开；从可读透明度开始，不让用户等待动画才看到内容。

首屏现有可点击卡片支持最大 ±1.5° Tilt / 2px 上浮，尺寸、布局和命中逻辑不变。表格行、PDF 及长正文不倾斜。单个 IntersectionObserver 最多观察 24 个节点，首次进入视口显现后停止；移除节点即时 unobserve，后续列表节点通过有界 MutationObserver 发现。未触发/JS 失败/观察器不支持时内容仍然可见。

保留已有页面入口过渡及 Radix 焦点/退出动画；不重挂载 PDF 来实现转场。Reader 单双栏、阅读相机、LRU 与实际 PDF 像素渲染没有变化。

## 6. 加载与资源优化

Library 改为和 Reader / Settings 相同的路由 lazy import，Overview 不再加载整个文献表格模块。保持同一个 WorkspaceProvider；返回/前进、筛选状态及阅读缓存继续工作。

| 构建产物（十进制 kB） | 基线 | 完成 |
| --- | ---: | ---: |
| 首屏主 JS | 747.90 | 656.39 |
| 主 JS gzip | 227.60 | 202.62 |
| 共享 CSS / gzip | 117.41 / 21.06 | 127.28 / 22.60 |
| 独立 Library chunk / gzip | 无 | 85.04 / 23.27，进入 Library 才请求 |

首屏主 JS gzip 减少约 **11.0%**。没有新增生产依赖；视觉 CSS gzip 增加约 1.54kB。PDFium WASM 仍为约 7.90MB 原文件 / 3.24MB gzip，保持阅读时才加载，Overview 资源测试确认没有请求它。

HTML 增加真实品牌、产品说明和源码文档入口，脚本失败或禁用时仍可读；私有论文依然需要 JavaScript 和原连接协议，没有输出私有数据到 HTML。首次实现的兜底 margin collapse 曾引入 CLS 0.08355，已通过绝对定位与无外边距 body 修正，并完成三次复测；中间结果仍保留在性能证据中。品牌图明确尺寸；`robots.txt` 修正 SPA fallback 返回 HTML 导致的无效 robots 问题。CSP 保留原限制。

## 7. Lighthouse 前后对比

本机 Lighthouse 13.8.0 / Headless Chromium 159，生产构建预览，桌面 preset、provided throttling、匿名空工作区。每组顺序运行三次，测量期间没有并行构建或其他浏览器压测。中位数如下；它们是本地实验室数据，**不是线上 CrUX、真实 INP 或移动网络结果**。

| 指标 | 改造前 | 改造后 |
| --- | ---: | ---: |
| Performance，全部三次 | 100 / 100 / 100 | 100 / 100 / 100 |
| Accessibility | 96 | 100 |
| Best Practices | 96 | 96 |
| SEO | 91 | 100 |
| LCP | 250.7ms | 270.2ms |
| CLS | 0 | 0 |
| TBT | 0ms | 8.7ms |

LCP 单次分别为 354.0 / 250.7 / 243.6ms 与 349.0 / 255.8 / 270.2ms。基线已有 100 分，因此不声称性能总分提高或 LCP 变快；此次收益是减少首屏 JS 并在增加视觉层后保持优秀的本地加载表现。TBT 不是 INP。全部数值、方法与中间失败测量见 [lighthouse-comparison.json](qa/unified-liquid-glass/lighthouse-comparison.json)。

### 已连接测试库与 PDF 压测

隔离八篇合成论文的输入填值 + 两个 rAF 的自动化往返中位数为 64.3 → 61.5ms，只是测试链路耗时，不能命名为 INP。Library 单次空闲 rAF 样本中位数 16.7 → 33.3ms、P95 均约 33.4ms，超过 32ms 的样本 55 → 79 / 119；该测试提示 Headless 环境下全动态玻璃背景仍有合成开销，不能宣称全页面恒定 60fps。保留完整 [改造前](qa/unified-liquid-glass/before-chromium-metrics.json) / [改造后](qa/unified-liquid-glass/after-chromium-metrics.json) 原始证据。

重点阅读场景另测两个 120 页、各含 8MiB 附件的合成 PDF，35 次滚轮、149 个有效帧样本：

| PDF 指标 | 改造前 | 改造后 |
| --- | ---: | ---: |
| 首次栅格 | 1498ms | 1522ms |
| 滚动帧间隔中位数 / P95 | 16.7 / 16.8ms | 16.7 / 16.8ms |
| >32ms 样本 | 4 / 149 | 5 / 149 |
| 滚动后存活文档 / 栅格图数 | 5 / [4,6] | 5 / [4,6] |
| 滚动后 JS used heap | 43.28MB | 43.15MB |

阅读时暂停环境运动的策略保住了此场景的滚动表现。短时 heap/节点检查及原有缓存/LRU 回归未发现无界增长，不把短测试当作长期无泄漏证明。证据见 [PDF before](qa/unified-liquid-glass/pdf-before-chromium.json)、[PDF after](qa/unified-liquid-glass/pdf-after-chromium.json)。

## 8. 页面、组件与功能验证

先在原始提交完成 build、lint 和四页面浏览器基线，再修改视觉。全部修改后完成以下检查：

| 检查 | 结果 |
| --- | --- |
| `pnpm check`、`pnpm lint`、`pnpm test`、`pnpm build` | 通过；27 单元测试；原站 + New Web 组合构建 |
| 原站完整 E2E，Chromium / WebKit | 106 通过、12 个既有环境/浏览器条件跳过；搜索、组合 facets、排序、分页、目录、导入、上传、编辑和批量操作保持原行为 |
| 原站 PDF 回归 | 主题同步、常驻缩略图/目录、单双栏工具折叠、页签拖拽、八种沉浸/Inspector 状态、位置/缩放恢复、缓存复用和 LRU 检查通过 |
| 新视觉测试，Chromium / WebKit / Firefox | 13 通过、2 个非 Chromium 剪贴板权限测试跳过；四页面截图、单实例、按需加载、低性能、后台暂停、减少动态效果、无 JS、键盘、390/768/1280/1920px |
| 详情与资源专项，实际 Chromium | 完整标题/作者/摘要、原链接 href/新标签语义、真实剪贴板 BibTeX 内容、PDF 下载、浏览器前进/后退通过 |
| 组件/颜色专项 | 两种主题的搜索、筛选、Add paper、Import、Reader、Settings 截图；文字 Token 对比度 ≥4.5；高对比实色；没有 pageerror |
| Firefox 原生 forced-colors | 导航和阅读控件实色、内容可读，通过 |
| PDF 性能专项 | 通过；阅读正文 opacity 1，未被光学层变形 |
| 独立 `/new-web/` Chromium | 6 项既有回归通过，无源文件变化 |

`playwright.visual.config.ts` 可单独复跑本轮验收；CI 增加 Chromium 视觉检查。测试没有连接真实个人库。外链验证保留值及 target，不宣称验证第三方网站未来可用性。整套新视觉测试监听的运行时 pageerror 为零；Lighthouse 的现有 CSP Issues 与 source-map 提示见限制说明。

## 9. 前后截图与视觉复核

同一 1440×1000 Chromium、同一合成库、同一主要状态，不使用浏览器以外的虚构 UI 图。

| 页面 | 修改前 | 修改后 |
| --- | --- | --- |
| Overview | [before](qa/unified-liquid-glass/before-chromium-overview.png) | [after](qa/unified-liquid-glass/after-chromium-overview.png) |
| Library | [before](qa/unified-liquid-glass/before-chromium-library.png) | [after](qa/unified-liquid-glass/after-chromium-library.png) |
| Reader + 论文详情 | [before](qa/unified-liquid-glass/before-chromium-reader.png) | [after](qa/unified-liquid-glass/after-chromium-reader.png) |
| Settings | [before](qa/unified-liquid-glass/before-chromium-settings.png) | [after](qa/unified-liquid-glass/after-chromium-settings.png) |

![完成后的原站 Overview](qa/unified-liquid-glass/after-chromium-overview.png)

另有 WebKit / Firefox 四页、浅色减少动态效果、四种宽度及浮层状态，位于 [验收截图目录](qa/unified-liquid-glass/)。人工复核内容/功能层差异、内外边缘、卡片与侧栏对齐、长标题换行、手机 Header、详情滚动及浮层文字。发现首屏布局位移后修正再测；背景与表格没有叠加逐行模糊。截图禁用动画以方便比较，单实例/暂停/Tilt/偏好由实际浏览器状态断言验证。

## 10. 文件清单与职责

新增：

- `src/components/background/LiquidBackground.tsx`：装饰场景。
- `src/hooks/use-visual-reveal.ts`：有界、一次性显现。
- `src/styles/background.css`、`src/styles/materials.css`：背景与统一材质。
- `public/boot.css`、`public/robots.txt`：可读 HTML 兜底及正确 robots。
- `playwright.visual.config.ts`、`tests/visual-system.spec.ts`：浏览器验收与测量。
- 本报告、`docs/qa/unified-liquid-glass/`：基线/完成截图及测量证据。

修改：

- `src/main.tsx`：接入共享视觉层 hooks、Library 按需加载及样式。
- `src/hooks/use-glass-lighting.ts`：合并事件驱动光照、Tilt、视差和性能分级。
- `src/components/LiquidGlassSurface.tsx`：小控件折射增加设备/偏好门槛。
- `src/components/layout/application-shell.tsx`、`app-sidebar.tsx`：单背景、品牌明确尺寸。
- `src/styles/theme.css`、`motion.css`、`refinement.css`：Token、统一动效、移除旧背景定义。
- `src/pages/Overview.tsx`：为已有卡片增加视觉属性，未更换内容。
- `src/components/data-table/faceted-filter.tsx`：状态样式属性，筛选算法不变。
- `src/components/Explorer.tsx`：修正空标签占位位于 ul 下的列表结构。
- `src/components/Controls.tsx`：快捷键视觉提示标记为辅助技术隐藏，保留 aria-keyshortcuts。
- `src/components/theme-switch.tsx`、`index.html`：一致主题色、品牌可读兜底。
- `tests/ui.spec.ts`：更新主题 meta 色断言。
- `docs/UI_DESIGN_SYSTEM.md`：完整现行规范。
- `.github/workflows/ci.yml`、`.gitignore`：视觉回归与测试输出忽略。

没有修改 API、schema、数据文件、独立 New Web 源码、工作流同步协议或 lockfile。

## 11. 尚存限制与后续性能边界

1. 没有真实用户 CWV / INP 数据，也未进行真机移动网络、低端 GPU 或长时间高刷新屏压测。本地 Lighthouse 100 不等于线上所有设备满分。
2. Headless Library 动态合成样本仍有约 33ms 帧间隔，完整 Aurora/磨砂具有成本；低设备静态降级已覆盖，Reader 已暂停背景。后续增加效果前应在真实目标硬件做 GPU/合成分析，不应继续叠加大面积滤镜。
3. PDFium 冷启动 WASM 体积、私有 GitHub API 网络和首次大 PDF 下载仍是阅读瓶颈，本轮没有改变引擎、缓存或私有数据协议来追求分数。
4. Best Practices 96 保留：大型首方 JS 没有生产 source map，DevTools Issues 仍提示原有 CSP 配置。没有放宽 CSP 或移除安全限制刷分。
5. Lighthouse 还保留搜索按钮视觉快捷键与 accessible-name 的可选提示；按钮名称、aria-keyshortcuts、键盘打开和焦点已实测。它不应被误述为整站无障碍认证。
6. 减少透明度与 deviceMemory 等能力取决于浏览器实现；无支持时通过已实现的媒体/性能分级和高不透明度内容层回退。Web 的 CSS/SVG 玻璃是渐进增强，不能等同原生 macOS 的实时材质。

## 复跑命令

使用项目声明的 Node 24 / pnpm 11.25.0，先执行构建；本地运行时需允许 Playwright 浏览器启动。

```sh
pnpm check
pnpm lint
pnpm test
pnpm build
pnpm e2e
ROBOPAPER_FIREFOX=1 pnpm exec playwright test --config playwright.visual.config.ts
ROBOPAPER_SCREENSHOTS=docs/qa/unified-liquid-glass pnpm exec playwright test --project chromium --grep 'audits Liquid Glass themes'
ROBOPAPER_FIREFOX=1 pnpm exec playwright test --project firefox --grep 'renders solid materials under native Firefox forced colors'
ROBOPAPER_SPATIAL_BENCH=1 ROBOPAPER_SCREENSHOTS=/tmp/robopaper-bench ROBOPAPER_BENCH_LABEL=after pnpm exec playwright test --project chromium --workers=1
pnpm exec playwright test --config playwright.new-web.config.ts --project chromium
```

已有 preview 时设置 `ROBOPAPER_BASE_URL`，New Web 设置 `ROBOPAPER_NEW_WEB_URL`，避免启动竞争。Lighthouse 参数见测量 JSON，前后各三次串行执行。新测试输出含合成论文；不要将私有浏览器会话或个人 API 数据用于公共截图。
