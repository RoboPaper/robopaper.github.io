# RoboPaper Linear 设计系统

RoboPaper 是个人学术文献管理系统，覆盖 Overview、Library（Cards / Table / Folders）、Collection、Tag、arXiv 导入、搜索、Settings 与 Reader。2026-12-11 的视觉层从 Premium Glass 收敛到 Linear 语言：深色画布、平板表面、1px 发丝线、靛蓝强调色、短半径、克制的半透明和几乎不使用阴影。功能、路由、数据模型、PDF 路径和已有用户偏好全部保持不变。

## 设计原则

1. **内容优先。** 画布是安静的背景，导航和工具退到边缘；文献标题、摘要和 PDF 是页面上唯一的高对比区域。
2. **结构靠线，不靠影。** 面板之间用 1px 边框和明度差分层；卡片不投外部阴影，只在深色模式加一条 1px 内高光。
3. **一种强调色。** 靛蓝只用于主操作、当前选中、链接和焦点环。标签继续使用用户自己的颜色。
4. **两种材质。** 导航、Header、浮层是半透明磨砂；内容表面是 55%–100% 的稳定底色。表格行、PDF 纸张和正文不叠加 blur。
5. **短动效。** 120–240ms，`cubic-bezier(.2,0,0,1)`；没有持续运行的 JavaScript 动画循环，没有 pointer 光晕和逐帧 Shader。
6. **可退化。** 减少透明度、高对比、强制配色、`prefers-reduced-motion`、无 `backdrop-filter` 都有实色或静态回退。

## 架构与文件职责

| 文件 | 职责 |
| --- | --- |
| `src/styles/theme.css` | 唯一的颜色、几何、字体、材质、动效 Token 源；浅色在 `:root`，深色在 `.dark` |
| `src/styles/index.css` | Tailwind 引入、基础重置、排版和共享工具类 |
| `src/styles/navigation.css` | 侧栏展开面板、56px 图标轨道、折叠/展开互斥、移动抽屉 |
| `src/styles/refinement.css` | 全出血外壳、48px Header、滚动容器、面板对齐 |
| `src/styles/materials.css` | 导航 / Header / 内容 / 卡片 / 浮层的材质映射与兼容性回退 |
| `src/styles/background.css` | 固定背景图、遮罩、静态环境光；无 Canvas / WebGL |
| `src/styles/papers.css` | 论文卡片、列表和容器查询列数 |
| `src/styles/home.css` | Overview 的编辑式网格、Collection、常用链接 |
| `src/styles/glass.css` | 阅读器控件、Popover、菜单的少量功能玻璃 |
| `src/styles/motion.css` | 按压、选择、展开、页面进入和减少动态效果 |
| `src/styles/linear.css` | **最后加载**的 Linear 覆盖层：排版、间距、卡片、按钮、响应式细节 |
| `src/components/layout/app-sidebar.tsx` | 展开面板与图标轨道二选一渲染 |
| `src/components/layout/icon-rail.tsx` | 折叠态图标导航 |
| `src/components/layout/application-shell.tsx` | 外壳、Header、侧栏宽度 CSS 变量 |
| `src/components/background/WorkspaceBackground.tsx` | 单实例静态背景 |
| `src/hooks/use-visual-environment.ts` | 能力/可见性分级，只写 `data-*`，不逐帧渲染 |

`linear.css` 在 `src/main.tsx` 中最后 import；它不带 `@layer`，因此可以覆盖 Tailwind 的 layered utilities。新增视觉规则优先写 Token 或 `linear.css`，不要改组件里的数据逻辑。

## 布局几何

| 项目 | 值 |
| --- | --- |
| 外壳 | 全出血，`--shell-gutter: 0px`；无 8–12px 外边距，无圆角外框 |
| Header | 48px，底部 1px 发丝线；桌面端吸顶在内容顶部 |
| 展开侧栏 | 默认 248px，可拖动 190–360px；双击或键盘 Home 恢复 248px |
| 折叠侧栏 | 56px 图标轨道，与内容之间只有 1px 分隔线 |
| 内容内边距 | 桌面 36px；≤767px 20px；≤430px 16px |
| 内容最大宽 | Overview 1100px；Library/Settings 1240px |
| 卡片 / 浮层 / 控件半径 | 10px / 12px / 7–8px |
| 断点 | 视口 <768px 使用抽屉；768–1099px 默认折叠，可临时展开；≥1100px 跟随用户偏好 |
| 层级 | background 0 / workspace 1 / toolbar 40 / overlay 50 / menu 60 |

内容区自身滚动（`main` 是滚动容器），Header 不随内容移出；移动端抽屉使用 Radix Sheet，焦点与 Esc 行为不变。

## 颜色 Token

| 语义 | Light | Dark |
| --- | --- | --- |
| `--workspace` | `#f5f5f7` | `#08090a` |
| `--background` | `#ffffff` | `#08090a` |
| `--card` | `#ffffff` | `#0f1012` |
| `--popover` | `#ffffff` | `#141519` |
| `--foreground` | `#18181b` | `#f7f8f8` |
| `--muted-foreground` | `#6b6f76` | `#8a8f98` |
| `--primary` / `--primary-foreground` | `#5e6ad2` / `#ffffff` | `#8b93e8` / `#0b0c0e` |
| `--secondary` / `--accent` | `#f4f4f5` | `#1a1b1f` / `#1c1d21` |
| `--border` | `rgb(9 9 11 / .09)` | `rgb(255 255 255 / .085)` |
| `--input` | `rgb(9 9 11 / .14)` | `rgb(255 255 255 / .14)` |
| `--destructive` / `--destructive-foreground` | `#d92d20` / `#ffffff` | `#f97066` / `#1a0b08` |
| `--sidebar` | `rgb(247 247 248 / .55)` | `rgb(10 11 13 / .52)` |
| `--sidebar-foreground` | `#3f3f46` | `#b7bcc4` |
| `--header-surface` | `rgb(255 255 255 / .62)` | `rgb(9 10 12 / .58)` |
| `--surface-content` | `rgb(255 255 255 / .35)` | `rgb(8 9 10 / .55)` |
| `--surface-floating` | `rgb(255 255 255 / .97)` | `rgb(20 21 24 / .97)` |

对比度（Token 级别，Chromium 实测）：Light 正文/卡片 17.72、次要文字/卡片 5.05、主按钮 4.70；Dark 17.89、5.86、6.93。全部 ≥4.5:1。焦点环 `--ring` 使用同一强调色，配合 2px outline + 2px offset；不使用低对比的纯色块表示焦点。

## 材质

| 层 | Light | Dark | 处理 |
| --- | --- | --- | --- |
| 侧栏 | 55% 白 | 52% 黑 | `blur(24px) saturate(120%)` + 右侧 1px 线 |
| Header | 62% 白 | 58% 黑 | 同上，底部 1px 线 |
| 内容 | 35% 白 | 55% 黑 | `blur(28px)`；让背景图在正文区仍可感知但不干扰阅读 |
| 卡片 | 实色 `--card` | 实色 `--card` | 1px 边框；深色加 `inset 0 1px 0 rgb(255 255 255/.035)` |
| Dialog / Menu | 97% 白 | 97% `#141519` | 实色 + 1px 边 + 浮层阴影 |
| Reader 工具 | 90% | 90% | 小面积 blur；PDF 纸张不参与 |

`backdrop-filter` 只出现在导航、Header、内容壳和小型浮层。表格行、卡片文字、PDF canvas、搜索高亮和选择层不加滤镜，避免文字被背景干扰。材质回退：

- `prefers-reduced-transparency: reduce`：侧栏/Header/内容改为实色，去掉背景图。
- `prefers-contrast: more`：背景图关闭，边框加深，半透明改为实色。
- `forced-colors: active`：使用系统色；标题渐变、阴影、背景图全部关闭。
- 不支持 `backdrop-filter`：使用 `--surface-*` 实色，布局不变。
- 低性能 / 触屏 / saveData：关闭背景动画与强化光斑，材质保持静态。

## 背景

`public/backgrounds/linear-atmosphere-light.webp`（13KB）与 `linear-atmosphere-dark.webp`（15KB）是 2560×1440 的本地生成图：确定性 value-noise 星云 + 左上冷靛蓝径向光 + 右下淡紫/天蓝 + 细颗粒去 banding。浅色使用“向颜料混色”而不是加光，平均 RGB 约 239/239/252，通道标准差 3.9/4.2/8.2；深色平均 RGB 约 17/18/34。生成脚本在 `docs/qa/linear-2026-12-11/generate-backgrounds.py`，可重跑。

背景是固定单层 `.app-background`：`background-size: cover`，上覆 `--background-overlay`，`::after` 再加一层静态径向光。没有 Canvas、WebGL、视频、远程图片、指针跟随或视差。背景图只在同一主题内请求一次；切换主题会请求对应的另一张图（同源）。`/backgrounds/SOURCES.md` 记录来源与再生成方式。

## 字体与图标

- 字体栈：`-apple-system, BlinkMacSystemFont, Inter, Segoe UI, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif`。Inter 使用同源 WOFF2，`swap`；不请求第三方字体。
- 字号：正文 15/24，UI 与列表 13/20，元数据 12/16，页面标题 22/28，首页 Hero `clamp(30px, 2.7vw, 40px)`。数字 `tabular-nums`。
- 标题字重 600，字距 `-.022em`；首页 Hero `-.038em`，并用从 100% 到 60% 前景色的渐变裁切文字（强制配色与打印时回退实色）。
- 图标 Lucide，常规 16px，描边 1.6；图标按钮必须有可访问名称。

## 导航状态机

侧栏只有两种形态，**不会同时出现黑色轨道和文字菜单**：

| 状态 | 渲染 | 宽度 | 入口 |
| --- | --- | --- | --- |
| 展开 | `.navigation-panel`：品牌行、Collections、Tags、Settings、账户 | 190–360px，默认 248px | Header 触发器；轨道底部 Expand |
| 折叠 | `.icon-rail`：品牌图标、Library/Settings、Expand、账户 | 56px | 面板头部 Collapse；Header 触发器 |
| 移动 | Sheet 抽屉中的完整面板 | 288px | Header 触发器 |

- 互斥由 `AppSidebar` 的条件渲染保证：`collapsed ? <IconRail/> : <div className="navigation-panel">…</div>`。
- `α` 宽度状态写入 `--navigation-panel-width`；`--sidebar-width` 与 `--sidebar-width-icon` 由 `SidebarProvider` 统一提供，拖拽时内容宽度实时跟随。
- 拖动把手是 12px 宽的 `role="separator"`，支持 Pointer Capture、`ArrowLeft/Right`（16px，Shift 64px）、`Home/End`、双击恢复默认；宽度持久化到 `rp:navigation-width`，损坏值回退 248。
- 展开态 `Collapse navigation` 与折叠态 `Expand navigation` 互斥存在；Header 的 `Toggle Sidebar` 始终可用。
- 折叠/展开切换是即时的（无宽度动画），拖拽期间 `transition: none`，避免内容宽度滞后于指针。
- 移动端不渲染轨道；抽屉打开时背景滚动锁定，Esc 和遮罩关闭，焦点返回触发器。

## 组件规则

- **Button**：默认 36px 高、圆角 7px、500 字重；primary 靛蓝，secondary/outline/ghost 中性。`destructive` 使用独立前景 Token（深色为深色文字），不在深色主题用白字压浅红。
- **Input/Select**：36px 高、8px 圆角、1px `--input` 边；焦点 2px 靛蓝环。搜索框桌面 32–36px，首页大搜索 44px。
- **Card**：实色 + 1px 边 + 10px 圆角；没有外部阴影。紧凑模式（Library 的紧凑密度）内距 14×16px，隐藏摘要与页脚，只保留标题/作者/状态。
- **Dialog/Sheet**：实色浮层，12px 圆角，标题 15–17px；遮罩 `bg-black/50`；关闭按钮有可访问名称。
- **Tabs/Pills**：选中态用 `--surface-selected` 中性填充，不用阴影；计数使用 tabular-nums。
- **Paper card**：标题 2 行截断，摘要 3 行截断；hover 只改变边框和背景，不上浮、不倾斜。
- **Table**：行高 44px，表头 12px 大写字距，行分隔 1px；固定列宽与用户列偏好不变。
- **Empty state**：虚线边框 + 中性图标，不使用插画或渐变。

## Motion 与性能

| 场景 | 规则 |
| --- | --- |
| Hover / Focus | 120–180ms，背景与边框 |
| Press | `scale(.99)`，不改变布局 |
| 页面进入 | 200ms，4px 位移；不重建 PDF |
| 首页显现 | `--motion-reveal` 280ms，一次后停止；内容始终可读 |
| 背景 | 静态；`data-motion` 只做能力分级，没有 38s/51s 循环 |
| 骨架 | 1.8s shimmer；`prefers-reduced-motion` 下静止 |

`useVisualEnvironment` 读取宽度、指针、`prefers-reduced-motion`、`prefers-reduced-transparency`、`prefers-contrast`、`forced-colors`、`saveData`、CPU/内存，写入 `data-visual-motion` / `data-visual-quality`；不创建 rAF 循环，不监听指针位置。路由切换不新建背景实例。

## 可访问性

- 保留全部 Radix 焦点管理、键盘搜索（`⌘K` / `Ctrl+K`）、菜单方向键、Escape、焦点返回和 ARIA 名称。
- 导航折叠按钮维护 `aria-expanded` / `aria-controls`；拖拽分隔条有 `aria-valuemin/max/now` 与键盘操作。
- 对比度 ≥4.5:1；焦点环可见；状态不只靠颜色，配合图标/文字。
- 强制配色与打印时关闭渐变文字、背景图和阴影；减少动态效果时关闭过渡与按压。
- 触控目标 ≥36px；移动抽屉内的导航行 40px。

## 测试与维护

- `pnpm check` + `pnpm lint` + `pnpm test`：类型、Lint、27 个单元测试。
- `tests/premium-glass.spec.ts`：导航互斥、190–360 拖拽、键盘、双击复位、持久化、七档视口、移动抽屉、卡片/表格同数据源。
- `tests/ui.spec.ts`：全站交互、品牌、背景图请求、几何、对比度、Dialog、导入、PDF、强制配色。
- `tests/visual-system.spec.ts`：确定性截图轨迹、单背景实例、降级、低性能与元数据。
- `tests/new-web.spec.ts`：`/new-web/` 独立构建，不得受主站样式影响。
- 结果与截图见 [Linear 重设计实施报告](LINEAR_REDESIGN_REPORT_2026-12-11.md)。

不要为了视觉修改数据模型、持久化协议、PDF 缓存/LRU、阅读相机、`src/services/` 或 Pages 部署方式；不要读取同级私有仓库 `../paper-library`；不要改动 `apps/new-web/`。