# RoboPaper UI 2.0 设计系统

RoboPaper 是以论文为主体的桌面科研工作空间。默认使用 Spatial Reader，沉浸阅读使用 Immersive Focus。导航、控件与信息浮层承载玻璃材质，PDF 纸张维持实体与清晰度。Overview、文件夹列表和 Settings 继续使用高不透明度内容面板。

## 架构与适用范围

React 19、Tailwind 4 和现有 Shadcn/Radix 组件负责应用界面。EmbedPDF **3.4.0** 负责 PDFium 渲染、虚拟化、文本选择、搜索、目录、链接及阅读相机。双栏是两个独立文档工作区，同一 PDF 的双页展示仍由 EmbedPDF View Controls 管理。

- `theme.css` 集中声明几何、字体、颜色、材质、光影与动效令牌。
- `refinement.css` 管理应用外壳和公共内容组件。
- `glass.css` 提供 Subtle / Clear / Balanced / Solid 四级共享材质。
- `reader.css` 管理透明阅读舞台、页签、分栏、Inspector、沉浸与响应式布局。
- `LiquidGlassSurface.tsx` 为小面积交互层提供静态边缘位移增强。文字和图标始终位于独立的兄弟层。
- `pdfViewerConfig.ts` 通过 EmbedPDF 官方 Layout、Theme Tokens 和 Stage 配置定义悬浮栏与纸张空间。
- `PdfWorkspace.tsx` 保留原有文档缓存、LRU、阅读位置同步与视图恢复机制。

## Spatial Layer System

| 层级 | 组件 | 材质与规则 |
| --- | --- | --- |
| 0 | 全局环境 | 同源 WebP，固定、居中、Cover，85% 饱和度。默认遮罩 14% 浅色 / 16% 深色。 |
| 1 | 主导航 | 48% 冷调基色、16px blur、115% saturation，细边缘高光和轻阴影。 |
| 2 | Reader 舞台 | 18% 外壳，内部 Reader / PDF shell / canvas 透明，无舞台光学滤镜。普通页面维持 95% 内容表面。 |
| 3 | PDF 纸张 | 100% 不透明，不添加模糊、折射、透视或装饰动画。使用独立多层纸张阴影。 |
| 4 | 阅读控件 | 浅色 55% / 深色 62% Balanced Glass，12px blur，方向高光与柔和悬浮阴影。 |
| 5 | Inspector / Popover | 浅色 82% / 深色 84% Solid Glass。正文可读性优先，避免嵌套光学滤镜。 |
| 6 | Details / Dialog | 高不透明度语义表面，Radix 管理焦点、层级、关闭与返回。 |

半透明只作用于材质底色。不得给包含正文、图标或 PDF 的整个组件设置透明度。不同层级不能机械复用相同填充与阴影。

## Design Tokens

| 类别 | 令牌 | 规范 |
| --- | --- | --- |
| 圆角 | `--ui-radius-{4,6,8,12}` | 标签 4px，按钮和输入 6px，卡片及原生 PDF 浮动控件 8px，主面板、页签容器、Inspector、Dialog 12px。PDF 保持引擎原生近直角纸张。 |
| 间距 | `--space-{1,2,3,4,6,8}` | 4 / 8 / 12 / 16 / 24 / 32px。基于 4pt 网格组织字段、分组和留白。 |
| 外壳 | `--shell-gutter` / `--header-height` | 10px 面板外距、64px 常规 Header。导航与右面板上下对齐。 |
| Reader | `--reader-control-inset` / `--reader-toolbar-height` | 外层控件距边缘 12px，常规高度 40px。EmbedPDF 原生悬浮栏保持官方 20px 安全边距。 |
| 分栏 | `--reader-split-gap` | 16px 透明热区，平时无实体分隔线。Hover、拖拽和键盘聚焦时出现轻反馈。 |
| Inspector | `--inspector-width` | 默认 260px，最大不超过视口减 24px，12px 内边距、8–12px 字段间距。 |
| 材质 | `--navigation-opacity` / `--content-opacity` / `--reader-surface` | 导航 .48，普通内容 .95，Reader .18。 |
| 玻璃 | `--glass-clear` / `--glass-toolbar` / `--glass-solid` | Clear 45% / 48%，Balanced 55% / 62%，Solid 82% / 84%，顺序为浅 / 深主题。 |
| 光学 | `--glass-blur` / `--glass-refraction` / `--glass-rim-width` | blur 12px，Inspector 16px；4px 位移比例，5px 边缘带。中心位移场近中性，不过滤前景文字。 |
| 高光 | `--glass-specular` / `--glass-inner` / `--glass-border` | 浅色 48% / 18% / 38%；深色 34% / 10% / 24%。环境光渐变峰值 7–8%。 |
| 光影 | `--glass-toolbar-shadow` | 两层内高光，加 4px/12px 与 12px/32px 柔和外阴影，外阴影透明度 8–10%。 |
| 纸张 | `--pdf-page-shadow` | 浅色 1px/3px/.12、8px/24px/.12、20px/48px/.10；深色对应 .20 / .20 / .18。 |
| 语义色 | `--foreground` / `--muted-foreground` / `--ring` / `--primary` | 沿用品牌和主题语义色。颜色不独自承担激活、错误与焦点含义。 |
| 动效 | `--motion-fast` / `--motion-normal` / `--motion-slow` / `--motion-ease` | 150 / 180 / 200ms，`cubic-bezier(.2,0,0,1)`。 |

Stage 配置中的几何以 **屏幕像素数值** 传入，不接受 CSS 字符串。统一在 `readerPlugins` 中声明，禁止各阅读实例重新定义。纸张外围左右 32px，窄于 640px 的阅读实例降为 16px；顶部 24px、底部 104px 保证首尾页可以完全滚动到浮动控件之外；页间距固定为 24px，不随缩放膨胀。

### 字体与图标

系统无衬线优先，Inter 从同源资源补充。正文 16/24px，常规控件与列表 14/20px，元数据与 Inspector 12/16px。页面标题 28/36px、字重 600，移动端 24px。日期、页码及缩放使用等宽数字。Inspector 长标题单行省略，完整内容通过 title 与 Details 访问。

Lucide 常规图标 16px，必要时 18 / 20px，描边 1.75。PDF 引擎保留自身完整且一致的图标系统。图标按钮必须具备 ARIA 名称、Hover 和可见键盘焦点。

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

大型导航使用稳定 CSS 玻璃。顶部页签容器采用 `LiquidGlassSurface` 的 CSS 材质；Info 与沉浸按钮所在的小型控制组启用 `refract`，仅在 Chromium 且语法支持时启用 SVG `feImage` + `feDisplacementMap`。位移场由圆角矩形边缘法线生成，只在尺寸变化时重算，并限制在不超过 320×100px 的控件；没有逐帧光学动画。Clear 控件模糊 8px，模糊先于位移，保留边缘折射；前景文字、图标和命中坐标不参与位移。

CSS.supports 仅用于语法门槛，不是画面支持证明。Chrome 的增强与关闭增强截图使用相同栅格背景做像素对照，结果记录于性能证据目录。WebKit、Firefox 使用实际验证过的 CSS Glass，不传 SVG backdrop URL。Edge 与 Chrome 共用 Chromium 路径，本轮没有单独安装 Edge 验证。Firefox 动态 contrast 模拟会使既有样式表保留旧计算值，因此该测试在设定偏好后重新加载，并另测原生 forced-colors 首选项。

原生 PDF 悬浮栏通过公开 `::part(toolbar)` 与主题 token 统一材质。缩略图和目录按当前产品要求使用可调整宽度的 dock：点击条目后仍常驻，只有切换面板或主动关闭时收起；也可从折叠工具菜单唤出。搜索仍使用临时 overlay / sheet，Info 仍为浮层。没有引入 Headless 重写，也没有在舞台或 PDF 上添加 WebGL、DOM 截图复制或光学滤镜。

高对比、减少透明度关闭光学层、背景图及渐变并使用实色。`prefers-reduced-motion` 关闭非必要过渡。缺少 backdrop-filter 时使用实色浮层。系统减少透明度媒体查询的支持取决于浏览器。

## Background System

继续复用六张本地 2560×1440 WebP，总量约 150KiB，无运行时第三方图片请求。平滑抽象画面压缩后小于建议体积，分辨率和许可均保留。作者、来源、许可证见 [背景资源登记](../public/backgrounds/SOURCES.md)。

默认浅色 Ice Channel（cool-light-2），默认深色 Ming Huang 银蓝阴影（cool-dark-2）。前者提供均匀冰蓝空间，后者使深色玻璃有可辨环境光。Silver 褶皱会分散阅读注意力，Teal 的局部色彩更强，保留为候选。六候选均在 UI 2.0 当前 Reader 的两种主题中实际渲染比较。[候选实拍](screenshots/spatial-ui/after/audit/)

背景不随 PDF 滚动。只有一个全局固定图片层和独立遮罩；更换主题只下载当前主题所用文件。`--background-image:none` 提供纯色底验证。

## 视觉验收与开发约束

[改造前](screenshots/spatial-ui/before/) · [八种阅读组合](screenshots/spatial-ui/after/) · [主题、背景和响应式](screenshots/spatial-ui/after/audit/) · [性能与光学对照](screenshots/spatial-ui/performance/)

所有截图来自生产构建和合成测试 PDF。测试使用隔离的 GitHub API 模拟接口，不访问或修改私人论文库。截图前后对比包含默认 Info 宽边栏到按需浮层、旧灰底到透明舞台、普通到沉浸及单双栏。

第一轮截图发现底部缩放按钮重复、Inspector 长标题撑大内部容器、浮层动画中间帧影响比较。已删除重复控制，约束字段网格与滚动容器宽度，并在采集时完成动画。首轮曾将原生面板统一为 overlay；随后按阅读反馈将缩略图与目录恢复为常驻 dock，搜索和 Info 仍按需出现。当前工具栏与主题规则见 [Reader 紧凑布局修正](READER_COMPACT_UPDATE.md)。

维护时优先使用共享 token、基础 UI 和既有 Workspace 服务。严禁为视觉改变数据模型、对 PDF 正文做玻璃处理、在模式切换时更换 Viewer 的非 live 配置，或新加持续高开销的动画依赖。最终功能与性能结果见 [UI 2.0 验证记录](UI_2_VALIDATION.md)。

设计依据为 [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/)、[Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) 和 [EmbedPDF Layout](https://www.embedpdf.com/docs/viewer/react/customize/layout)。apple-design 本地资料中 `liquid-glass.md` 的功能层原则、`layout.md` 的层级与对齐、`popovers.md` 的临时信息规范用于 Web 组件实现。参考项目代码与许可证的核查见 [技术调研](UI_2_RESEARCH.md)。
