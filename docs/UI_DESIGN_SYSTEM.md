# RoboPaper Liquid Glass 设计系统

RoboPaper 是个人学术文献管理系统，面向论文组织、检索与阅读。采用 Overview 首页及 Library（Table / Folders）、集合、标签、导入、搜索和现有 Reader；视觉工作不扩展为科研项目管理、关系网络或 AI 工作台。

首次访问默认深色，已保存的 Light / Dark / System 设置继续生效。`public/theme-init.js` 在首次绘制前应用偏好，`ThemeProvider` 负责运行期间同步。禁止视觉更新清除任何用户设置、文献记录或阅读位置。

## 架构与职责

React 19 + Tailwind 4 + 现有 Radix/Shadcn 基础组件；PDF 使用 EmbedPDF 3.4.0 / PDFium。没有新增动画、WebGL 或 UI 框架依赖。

| 文件 | 职责 |
| --- | --- |
| `src/styles/theme.css` | 唯一的语义色、几何、字体、玻璃、阴影、层级和动效 Token 源 |
| `refinement.css` | 外壳对齐、页面留白、现有组件基础布局 |
| `background.css` / `LiquidBackground.tsx` | 全站单实例 Aurora、细网格、光点和指针光晕；不参与命中或内容布局 |
| `materials.css` | Primary / Secondary / Subtle 材质映射及兼容性、低性能降级 |
| `glass.css` | 功能层玻璃、边缘光学层、局部光照与无滤镜降级 |
| `motion.css` | 按压、选择、展开、页面、骨架屏及减少动态效果规则 |
| `reader.css` | 保留紧凑 Reader 的布局、双栏、页签、Inspector 与沉浸模式 |
| `LiquidGlassSurface.tsx` | 已有玻璃组件：Subtle / Balanced / Clear / Solid；仅小控件可选边缘折射 |
| `use-glass-lighting.ts` | 委托 Pointer Events、事件驱动 rAF、可见性/性能分级、局部光照和克制 Tilt；无逐帧 React state |
| `use-visual-reveal.ts` | 单个有界 IntersectionObserver，首次进入视口显现；移除节点及时释放 |
| `SidebarNavigation` | 复用导航链接，单一选中材质通过 transform 平滑移动 |
| `Button` / `Input` / `Dialog` 等 | 保持原有语义、焦点和行为，共享视觉规则；不另造一套 GlassButton 等重复组件 |

## 颜色与可读性

| 语义 | Dark | Light |
| --- | --- | --- |
| 环境 `--workspace` / `--space-base` | #071A20 | #E7F1ED |
| 内容 `--background` / `--card` | #071A20 / #0B252C | #EEF5F1 / #F5FBF7 |
| 浮层 `--popover` | #0D2B32 | #F1F8F4 |
| 正文 `--foreground` | #EAF3F1 | #193832 |
| 次要文字 `--muted-foreground` | #9BB2B1 | #4F6C65 |
| 主操作 `--primary` | #72CBBE | #2F6F68 |
| 主操作文字 `--primary-foreground` | #082923 | #FFFFFF |
| 蓝 / 紫 / 金 | #9CB8E8 / #B9A6DF / #D9BB91 | #587BAC / #8670AD / #91713E |

主强调色用于 Add paper、当前选择图标和状态。其余控件以中性色为主。标签沿用用户设定颜色，禁止替换已有标签配色。正文、次要文字与主按钮文字的 Token 对比度通过浏览器检查达到 4.5:1；精确结果见 `qa/unified-liquid-glass/liquid-audit/audit.json`。这属于 Token 对比检查，不将其宣称为所有透明背景像素的全自动无障碍认证。

## 材质分层

| 级别 | 范围 | 材质 |
| --- | --- | --- |
| Primary Glass | Sidebar / Header / Dialog / Menu / Popover | 浅 rgba(239,248,243,.80)，深 rgba(10,35,42,.72)；20px blur / 125% saturation；浮层使用更厚实底色，1px 边缘及柔和高光 |
| Secondary Glass | 首页继续阅读、统计、Collection、论文列表容器 | 浅 rgba(248,252,250,.94)，深 rgba(11,37,44,.95)；不叠加 backdrop blur，稳定承载长标题与正文 |
| Subtle Glass | 筛选 Pills / Badge / Input / 小控件 | 深 rgba(114,203,190,.065)，浅 rgba(47,111,104,.055)；无 blur，Selected 另用边缘和状态图标表达 |
| Content Surface | 文献表格 / 元数据 / PDF 正文 | 主面板底色 96% 或实色；表格行和 PDF 没有鼠标光效、折射或背景模糊 |
| Reader Controls | 页签栏 / 浮动控件 / Info | 浅 80% / 深 86%；Clear 浅 64% / 深 74%，只用于小面积阅读控件；实色降级保留文字、边缘和命中位置 |

文字不能与光学层一起模糊或位移，组件整体不能使用 opacity 伪装半透明材质。页面过渡的短暂淡入除外。不要逐行添加玻璃，也不要在大面积 PDF 上施加 SVG 滤镜。

局部高光通过 `--light-x` / `--light-y` / `--light-strength` 驱动，仅 `.glass-light` 与 `.liquid-glass` 响应。每次进入读取几何，移动最多每个 rAF 写一次 CSS Variables；离开后淡出并清理。没有持续运行的 JavaScript 动画。触屏、减少动态效果、减少透明度、高对比和强制配色均禁用鼠标光效。

## 几何、字体与图标

| 类型 | Token / 规则 |
| --- | --- |
| 小细节 | `--ui-radius-{4,6,8,12}` = 4 / 6 / 8 / 12px，服务标签、页签与嵌套元素 |
| 控件 | `--radius-control` = 10px；按钮与导航行 |
| 输入 / 工具条 | `--radius-input` = 12px；Input / Select / 统计与菜单 |
| 主面板 | `--radius-panel` = 18px；左右面板完全一致 |
| 浮动窗口 | `--radius-floating` = 20px；Dialog / Sheet |
| 间距 | `--space-{1,2,3,4,6,8}` = 4 / 8 / 12 / 16 / 24 / 32px |
| 外壳 | `--shell-gutter` = 12px；常规 Header 64px；内容边距桌面 32px、手机 16px |
| 阅读区 | 顶部工作区 40px，控件内距 12px，双栏分隔热区 16px；保留既有紧凑布局 |
| 层级 | background 0 / workspace 1 / toolbar 40 / overlay 50 / nested menu 60 |

系统 UI 字体优先，Inter 同源加载；中文回退 PingFang SC / Hiragino Sans GB / Microsoft YaHei。正文 16/24、列表与控件 14/20、元数据 12/16、页面标题 28/36；常规字重 400/500，标题 600。数字使用 tabular-nums。禁止用超大标题降低文献信息密度。

应用图标统一 Lucide，常规 16px，描边 1.75；PDF 引擎继续使用其自身一致的图标系统。图标按钮必须有可访问名称。保留既有 ARIA、键盘搜索、焦点反馈、菜单导航和 Escape 关闭行为。

Collection 行、文件夹图标、名称和展开按钮均使用普通箭头 `cursor: default`，并禁用无意义的文字选择；重命名 Input 单独恢复 `cursor: text` 与文字选择。拖拽热区仍使用 col-resize，论文页签保留 grab / grabbing。不要对整站设置统一 cursor。

## Motion Tokens 与交互

| 场景 | Token / 规则 |
| --- | --- |
| Hover / Focus | `--motion-fast` 150ms / `--motion-normal` 250ms，填充与边缘变化 |
| Press | `--press-scale` .99；不改变布局尺寸 |
| 选择移动 / Sheet | `--motion-slow` 450ms；导航使用 transform 与 cubic-bezier(.22,1,.36,1) |
| 常规缓动 | `--motion-ease` cubic-bezier(.2,0,0,1) |
| Popup / Collection 展开 | 250ms，复用 Radix 焦点、关闭、measured height，可立即逆转 |
| 页面进入 | `--motion-route` 280ms，4px 位移；保留已有页面规则，不动画或重建 PDF 实例 |
| 首屏 | 标题 600ms、副标题延后 90ms、搜索 450ms 延后 160ms；从可读的 .8 opacity / 6px 开始 |
| 显现 | `--motion-reveal` 600ms，最多同时观察 24 个目标，一次后停止；未触发的内容仍可见 |
| Tilt | 桌面鼠标最大 ±1.5°，上浮 2px，250ms 平滑恢复；仅首页现有可点击卡片，不用于表格/PDF |
| 环境光 | 两个静态模糊的径向光斑，38s / 51s 交替 transform；六个弱光点共用一个 63s CSS 层 |
| Loading | 共享 Skeleton 1.8s shimmer，保留原导入/PDF 状态文本 |

背景层级为 Base → Aurora → Grid / Particles → Pointer Light → Content。原 JPG 文件及 URL 保留，在 94%（浅）/95%（深）遮罩下作为微弱纹理，避免抢占学术内容。两团 Aurora 仅动画 transform，filter 固定；六个点共用一个元素，无 Canvas 粒子循环、WebGL、视频、远程图片或额外字体请求。440px 指针光晕只移动局部平面，避免每次指针移动重绘全屏渐变。背景视差最大横向 6px、纵向 4px，滚动额外不超过 8px。

`useGlassLighting` 通过 `data-visual-motion` 和独立的 `data-visual-quality` 管理分级，切换路由不创建新场景：

- 桌面宽度 ≥1024、精细指针、硬件条件允许：完整 CSS 环境动画、Pointer 和 Tilt。
- 手机、触控、窄窗口、saveData、CPU ≤4 或可用 deviceMemory ≤4GB：静态渐变、关闭粒子/Pointer/复杂折射，导航 blur 降至 10px，Reader 工具实色。
- Reader：暂停背景动画和视差；保留阅读工具自身局部反馈。
- 页面隐藏：取消待处理视觉 rAF、移除 Pointer 监听、暂停装饰和骨架动画；返回后按实际偏好恢复。
- `prefers-reduced-motion`：移除自定义动画、平滑滚动和按压缩放，保留静态材质。
- 减少透明度、高对比、强制配色：实色内容和浮层、关闭背景图、光学层与环境光。
- 不支持 backdrop-filter：使用实色浮层，不依赖滤镜才能辨识内容。

没有持续运行的 JavaScript 动画循环；Pointer 和滚动事件只合并到一个待执行帧，Observer、媒体查询和监听在卸载时释放。IO 对移除的节点及时 unobserve。禁止对论文长列表逐卡增加监听/Shader 或在隐藏标签页持续绘制。

## Spatial Reader 与 Floating Paper

默认保留主导航、全局搜索和多文档页签。Reader 不再显示独立的 64px 应用 Header，侧栏开关、搜索、明暗主题、文档页签、Info 和单双栏操作合并到顶部工作区。双栏额外保留各自的文档页签，避免混淆正在操作的论文。

PDF 工具全部位于底部。阅读实例宽度小于 760px 时，通过官方 LayoutEnv 回调将工具合成唯一的底部单行控制器，优先保留翻页、页码、缩放与 Fit Width，其余工具按可用宽度折叠进 More。宽阅读区可并排显示工具组与阅读控制器。响应式改变只调整原生 Layout 数据，不更换 Viewer 配置函数、不重建 PDF。手机不显示不可用的单双栏开关。

PDF canvas 与引擎 `background` 使用官方透明 token，纸张背景不变。官方 `page-shadow` 提供多层纸张阴影，不用外部 CSS 改写 PDF 坐标、页框或虚拟化结构。Original、Night、Sepia、Auto 保留，现有页面栅格选择器只处理配色，搜索高亮、文本选择与链接层不加滤镜。

主动切换网页 Light / Dark / System 主题时，将 PDF 配色切回 Auto，使纸张同步跟随当前主题；之后仍可单独选择 Original、Night 或 Sepia。此操作只改变配色，不重建 Viewer 或清除阅读位置。

现有阅读器为 `readOnly`。本轮保留已有 PDF 批注的显示和论文 Notes，不新增缺少保存协议的 PDF 批注写入功能。上传预览继续复用已有 PdfReader。

## Immersive Focus

Reader Mode 与 Single / Split 独立。进入沉浸模式隐藏主导航及 Header，扩大同一个 Reader 根节点，环境背景使用轻度暗化。不会调用 Fullscreen API，也不会改变 Viewer config 中会引发重建的 `layout` / `plugins`。浏览器全屏保留为独立操作，目标为应用根元素，保证 Radix Portal 中的 Inspector、菜单和详情在全屏内可用。

- 单栏与双栏均支持沉浸，当前文档、PDFium 实例、页码、缩放模式、相机和分栏比例继续保留。
- 闲置 2500ms 后仅改变控件透明度和命中状态，不改变布局尺寸。
- 鼠标移动、按下、滚轮、触摸、键盘与焦点进入唤醒控件。
- 工具栏 Hover / Focus、输入编辑、菜单、Inspector、搜索或其他 PDF 临时面板展开时保持可见。
- Esc 优先关闭内层菜单和临时信息，再退出沉浸。
- 隐藏控件仍保留键盘顺序，Tab 可以唤醒。禁止在渐隐时移除 DOM 或重建 PDF。

## 双文档布局

两个 PdfWorkspace 分别管理各自页签、文档缓存、页码、缩放、阅读相机与原生搜索状态。当前激活阅读区通过页签边缘和 `data-active` / 焦点表达。16px 分隔热区支持拖动和键盘箭头，两侧至少占 25%。比例保存在 `rp:reader-split-ratio`，模式切换不重置。

两个阅读区各自提供紧凑底部控制器，避免误操作另一文档。仅使用一个共享 Inspector，其数据跟随当前激活论文。窄于 768px 的窗口沿用单栏回退，保存双栏偏好以便恢复宽屏。

## Adaptive Inspector 与 Details

默认隐藏，通过顶部 Info 图标打开。Popover 宽 260px，不占阅读宽度；点击外部、Info 按钮或 Esc 关闭。仅在打开时挂载，关闭后释放浮层定位监听；Radix 管理打开后的焦点、嵌套多选、Select、标签编辑和键盘操作。没有实现可选 Pin，沉浸模式始终使用同一浮层。

核心字段为 Importance、Status、Collection、Tags、Date Added 和 Last Read。前四项可直接编辑，写入原有 Workspace / GitHub 提交管线并同步所有页面。日期仍使用真实 `created_at` / `last_read_at`，不推断累计阅读时长。标题只作当前文档识别。

Details 保留作者、会议、摘要、链接、完整编辑、下载、删除、BibTeX 与 Notes。Notes 草稿在关闭 Details 后保存在当前 Reader 的内存中，重新打开和切换已打开论文可恢复；成功保存或明确关闭论文页签后清理。页面刷新仍按原有规则只恢复已保存 Notes，不把草稿写入远程数据。

## Collection 产品术语与兼容

所有可见 Category / Categories 文案统一为 Collection / Collections，包括列表表头、列显示菜单、筛选器、导航、创建与编辑、上传、批量操作、错误与操作反馈。空关联显示 Unassigned，原 Inbox 入口保留。

数据仍使用 `categories`、`category_ids`、`category:` scope、原 JSON 路径和历史列 ID `Category`。多选、层级、拖拽、论文关联和文件夹同步语义不变。保留旧列宽及隐藏偏好，无数据迁移。历史 PDF 路径中的 `Uncategorized` 保持兼容。

## Liquid Glass 实现和限制

大型导航使用稳定 CSS 玻璃。顶部页签容器采用 `LiquidGlassSurface` 的 CSS 材质；Info 与沉浸按钮所在的小型控制组启用 `refract`，仅在桌面精细指针、非低性能模式的 Chromium 且语法支持时启用 SVG `feImage` + `feDisplacementMap`。位移场由圆角矩形边缘法线生成，只在尺寸变化时重算，并限制在不超过 320×100px 的控件；没有逐帧光学动画。Clear 控件模糊 8px，模糊先于位移，保留边缘折射；前景文字、图标和命中坐标不参与位移。

CSS.supports 仅用于语法门槛，不是画面支持证明。Chrome 的增强与关闭增强截图使用相同栅格背景做像素对照，结果记录于性能证据目录。WebKit、Firefox 不传 SVG backdrop URL。Firefox 在 Reader 使用更厚实的材质替代导航和阅读工具栏的 backdrop blur，保留边缘与阴影；Overview、Settings 与弹层仍使用 CSS Glass。生产 CSS 必须把带前缀的 filter 声明放在标准声明之前，避免前缀优化删除 Firefox 的重置规则。Edge 与 Chrome 共用 Chromium 路径，本轮没有单独安装 Edge 验证。Firefox 动态 contrast 模拟会使既有样式表保留旧计算值，因此该测试在设定偏好后重新加载，并另测原生 forced-colors 首选项。

原生 PDF 悬浮栏通过公开 `::part(toolbar)` 与主题 token 统一材质。缩略图和目录按当前产品要求使用可调整宽度的 dock：点击条目后仍常驻，只有切换面板或主动关闭时收起；也可从折叠工具菜单唤出。搜索仍使用临时 overlay / sheet，Info 仍为浮层。没有引入 Headless 重写，也没有在舞台或 PDF 上添加 WebGL、DOM 截图复制或光学滤镜。

高对比、减少透明度关闭光学层、背景图及渐变并使用实色。`prefers-reduced-motion` 关闭非必要过渡。缺少 backdrop-filter 时使用实色浮层。系统减少透明度媒体查询的支持取决于浏览器。

## 验证与维护约束

当前深海蓝绿色空间升级、基线/完成截图、性能数据与回归结果见 [统一视觉系统实施报告](UNIFIED_LIQUID_GLASS_REPORT.md)。历史实现见 [Liquid Glass 升级记录](LIQUID_GLASS_UPGRADE.md)。上一轮 Reader 缩略图/目录常驻、底部单行工具与 PDF 主题跟随规则继续有效，参见 [紧凑阅读修正](READER_COMPACT_UPDATE.md)。

测试在隔离的 GitHub API 模拟接口上操作合成 PDF，不连接或修改用户真实论文库。生产环境不内置演示论文。完整构建、Lint、类型检查、单元测试、浏览器交互、响应式和性能结果需实际运行后记录，不能用“编译通过”替代视觉验收。

后续开发先复用 Token 与基础组件。禁止为视觉改造修改数据模型、持久化协议、PDF 缓存/LRU、阅读相机或 Pages 部署方式；不得引入新的笔记、关系网络、AI 或项目管理模块。

## arXiv 导入表单

Import 与 Add paper 默认采用 arXiv，Upload PDF 保留为可切换标签。多行导入使用现有 Dialog、Choice、Button 与内容表面，逐篇显示标题/版本和独立 Collection。单篇仍使用完整元数据表单。批量执行不新增页面或库视图；状态与错误就近显示，成功项不可重复提交。操作与验证规则见 [arXiv 批量导入](ARXIV_BATCH_IMPORT.md)。


## 2026-12-11 原站首页和侧栏规范

Overview 是研究概览，Library 承载原有表格、文件夹、筛选和批量管理。首页分类卡片按自然名称排序，最多展示六个；继续阅读、计数和最近论文都来自已连接的真实个人库，不填充演示内容。阅读节律仅依据每篇论文最近一次访问日期，不推算阅读时长或完整访问次数。

左侧 Collections 在每一级使用数字优先、大小写不敏感的自然名称顺序（2 在 10 之前），分类下直接显示论文。折叠状态保存到现有树偏好；保留重命名、子分类、右键管理和拖入归类。不得重新增加独立的底部 Papers 列表。All papers、Inbox、Recently added、Recently read 为 Library 的智能视图；Inbox 只包含未分类论文，分类后自动移出。标签筛选保留并同步限制文件夹内的可见论文。

常用链接使用带文字的真实外链卡片，在新标签打开，不加载远程图标。背景使用项目所有者提供的 `/backgrounds/background.jpg` 原文件；通过 CSS 中央取景避开上下黑边，浅深色分别叠加可读性遮罩，增强对比度与减少透明度偏好继续覆盖图像/材质。新版 `/new-web/` 的主题与数据保持独立。


## 首屏和资源预算

Overview 不预载 Library 表格模块、Reader/PDFium 或所有 Dialog；Library、Reader、Settings、LibraryDialog 保持按需 import。更改路由加载策略时，必须保留同一个 WorkspaceProvider、阅读缓存、哈希历史与原有设置。不能为了首屏指标移除真实内容或读取私有仓库生成静态首页。

`index.html` 保留真实应用名称、产品说明及源码文档链接作为脚本失败/禁用时的可读兜底；这不是私有库 SSR。兜底使用绝对定位及无外边距 body，避免挂载时发生 margin collapse 造成布局位移。品牌图片明确尺寸，保留原文件与纵横比。现有同源 Inter WOFF2 使用 swap，系统字体优先，不引入第三方字体。PDF 的大 WASM 仅在使用阅读器时加载。

资源和功能验证必须使用隔离合成测试库。更换颜色、材质、动效后运行 `playwright.visual.config.ts`，复核四页面、浅深色、响应式、减少动态效果、低性能分级、无脚本、键盘和真实 PDF。性能报告区分匿名首页 Lighthouse、连接测试库的实验室交互、双栏 PDF 压测和真实用户数据；没有实测就不能声称满足真实 INP 或跨设备帧率。
