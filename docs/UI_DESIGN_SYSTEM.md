# RoboPaper 设计系统

RoboPaper 沿用 Shadcn Admin 的原生语义组件、品牌和导航习惯。桌面外壳采用克制的玻璃材质，论文内容保持实色，以阅读层级、留白和细边界区分导航、工具与内容。

## 令牌

通用几何、字体、状态与材质令牌定义在 [theme.css](../src/styles/theme.css)。[index.css](../src/styles/index.css) 提供原生基础层与本地字体，[refinement.css](../src/styles/refinement.css) 将令牌应用于站点外壳和公共组件，[reader.css](../src/styles/reader.css) 负责阅读分栏、页签和 PDF 正文的适配。

| 类别 | 令牌或映射 | 使用范围 |
| --- | --- | --- |
| 圆角 | `--ui-radius-4` / `rounded-sm` | 4px，复选框、紧凑标签、菜单行等内层控件 |
| 圆角 | `--ui-radius-6` / `rounded-md` | 6px，常规按钮、字段、侧栏条目、页签和小型浮层 |
| 圆角 | `--ui-radius-8` / `rounded-lg` | 8px，统计卡、表格和文件夹容器、下拉菜单和 Popover |
| 圆角 | `--ui-radius-12` / `rounded-xl` | 12px，并列的导航与内容面板、Dialog、AlertDialog 和 Sheet |
| 间距 | `--space-{1,2,3,4,6,8}` | 4 / 8 / 12 / 16 / 24 / 32px。紧凑控件用 4–8px，行内与字段组用 8–16px，页面区块用 16–32px。 |
| 外壳 | `--shell-gutter`、`--header-height`、`--page-padding` | 8px 面板留缝、64px Header、桌面 32px 与移动端 16px 的页面水平内边距。Reader 内容使用全宽工作区。 |
| 边界 | `--border-width`、`--border-subtle` | 1px 常规边界。输入、选中和键盘焦点继续使用各自语义颜色。 |
| 色彩 | `--background`、`--foreground`、`--card`、`--popover`、`--muted`、`--accent`、`--ring` | 基于 Shadcn 的明暗中性色。品牌素材沿用既有版本。分类和标签既有颜色用于小标记，状态、错误和评级保留各自含义。 |
| 材质 | `--workspace`、`--glass`、`--glass-edge`、`--content-surface` | 导航与 Header 用高不透明度玻璃，亮色 90%，暗色 94%。正文采用实色。菜单和 Popover 使用玻璃，主要对话框使用实色 popover。 |
| 材质 | `--material-blur`、`--material-saturation`、`--shadow-panel`、`--shadow-float` | 16px 模糊、115% 饱和度。浅阴影用于独立面板，较深阴影用于需要凸显层级的浮层。 |
| 动效 | `--motion-fast`、`--motion-normal`、`--motion-slow`、`--motion-ease` | 120 / 160 / 200ms，依次用于轻反馈、通用过渡和较大容器进出。 |
| 图标 | `--icon-size`、`--icon-stroke` | 通用 Lucide 图标 16px、线宽 1.75。品牌标志、可访问控件尺寸及 PDF 第三方组件按其语义单独处理。 |

4pt 网格用于容器、分组与交互布局。1px 细边框、图标光学校正、文字度量、控制器定位和 PDF 坐标随其实际需要处理。圆点和环形加载承载状态含义。

### 字体层级

使用系统无衬线及同站点提供的 Inter。正文采用 16px/24px。导航、表格和常规控件采用 14px/20px，次级元数据采用 12px/16px。分区标题可用 18px/24px，统计值使用等宽数字。Papers 和 Settings 使用共用页面标题样式，桌面 28px/36px、移动端 24px，字重 600。长标题、标签、文件夹与按钮按可用宽度换行或截断。表格可局部横向滚动，保持标题和动作可访问。

## 布局和组件

- **外壳**　使用同一 ApplicationShell 组织 Overview、Reader 和 Settings。桌面环境下，导航与内容是两个独立的 12px 圆角面板，使用同级边框、外边距和垂直对齐。Sidebar 沿用折叠与展开配置，窄屏通过 Sheet 访问导航。
- **分隔与缩放**　Sidebar 缩放热区保持原位置和键盘可达。在休止时隐藏视觉线条，悬停、拖动及键盘聚焦时显现。保留键盘箭头、双击复位与宽度偏好。Reader 的 PDF/详情分隔条有可见的焦点和活动反馈。
- **Overview 与文件夹视图**　标题和说明置前，统计区采用紧凑实色卡片，筛选和视图操作使用 Shadcn/Radix。表格与文件夹面板统一边框和圆角。选中、排序、列调整、分页和批量操作继续沿用原交互。标题、作者、分类、标签和状态保持各自的文字层级。
- **Reader**　保持原有单栏、双栏、阅读页签、排序与关闭、分栏大小、全屏及详情面板。工具区使用轻分隔和语义状态，PDF 栅格保持清晰。Original、Night、Sepia 和 Auto 的正文效果由阅读器控制，应用的深浅主题独立解析。
- **Settings 与表单**　页面标题、子导航、内容段、输入和操作按钮使用共享令牌。按钮按任务区分主操作、次操作和破坏性操作。GitHub 连接和仓库管理继续调用现有业务逻辑。
- **浮层和即时反馈**　Command、筛选 Popover、Select、Tooltip、菜单、Dialog、AlertDialog 与 Sheet 采用共享层级。大型表单和确认框使用实色表面。导入、上传、管理、删除的忙碌、错误及成功状态通过已有反馈通道呈现。

## 明暗、反馈与可访问性

- Light、Dark、System 共享同一几何和文字层级。实色正文、边界、前景及禁用状态由语义颜色决定。彩色标记与文本标签或图标结合。
- Hover、pressed、selected 与 focus-visible 根据控件语义使用 `accent`、`muted`、`ring`，危险操作使用 `destructive`。键盘焦点保留可见提示，浮层沿用 Radix 的焦点管理。
- `prefers-reduced-motion` 关闭长过渡和滚动动画。`prefers-reduced-transparency` 降低玻璃效果，`prefers-contrast: more` 加强边界。无背景模糊支持时使用实色。
- 通过窄屏检查文字换行、抽屉可访问性、表格局部滚动、宽页签以及双栏可用宽度。使用浏览器实测圆角、边框、面板对齐和滚动行为。

## 改造前审查

源码基线为 `307c18b`。在浏览器对同一视口采样，并逐项追踪公共组件、页面、弹窗、阅读器和样式表。 [原有源码](https://github.com/RoboPaper/robopaper.github.io/tree/307c18b) · [Before DOM 数据](screenshots/design-system/before/metrics.json)

| 范围 | 基线证据 | 整理目标 |
| --- | --- | --- |
| 整体外壳 | `refinement.css` 将 Sidebar 硬编码为 16px，内容容器的圆角依赖布局变体。1920×900 实测侧栏底部为 892px，内容底部约为 1146px，且内容面板没有外边框。 | 独立而一致的 12px 面板，等距边界，主内容自己处理滚动。 |
| Sidebar 拖拽 | `sidebar-resize.tsx` 在休止时绘制 1px 通长线，与实际面板边框形成双重分隔。 | 保留热区及全部操作，休止时只显示面板本身的边界。 |
| 形状与材质 | `theme.css` 的派生圆角为 8/10/12/16px，同时 `reader.css` 使用独立的圆角和胶囊。外壳与浮层分别采用 22px 与 24px 模糊。 | 统一 4/6/8/12px 形状与使用场景。用单一材质参数表达导航和紧凑浮层。 |
| 内容层级 | Overview 与 Settings 分别声明标题和页面留白，统计值、表头、设置表单及 Reader 页签有各自的细粒度尺寸。 | 共用页面标题与网格，内容内保持日期、作者和状态的层级。 |
| 组件状态 | 通用控件已具备 Shadcn 状态，但自定义 Reader 样式、顶部工具与侧栏使用各自的反馈时序。 | 集中状态与动效，保持键盘可操作，并尊重系统显示偏好。 |

## 浏览器验收

使用同一浏览器、固定视口及一致的浅色和深色偏好采集 Before/After。覆盖 Overview、Reader、Settings、筛选浮层、arXiv 导入和 PDF 上传。桌面宽屏、窄窗口和移动端同步检查面板边界、横向溢出及控件可用性。变更前后的浏览器证据见 [截图目录](screenshots/design-system/)。

### 本轮验证记录

- TypeScript、ESLint、11 项单元检查和 Vite 静态构建通过。Chrome 与 WebKit 完整回归通过 65 项，跳过两项重复截图和 WebKit 剪贴板项。新增面板对齐、静止隐藏拖拽条与键盘调整宽度的回归在两个浏览器均通过。最终六项定向检查包含 PDF 浏览、筛选及几何回归。
- 1920×900 和 1024×900 下，左右面板顶部均为 8px，底部均为 892px，边框 1px，圆角 12px。inset、sidebar 和 floating 三种已支持布局均检查了对齐。总览及设置在内容面板内滚动，工具栏保持可见。 [改后 DOM 数据](screenshots/design-system/after/metrics.json)
- 390px 视口实测文档宽度 390px。200% 根字号检查没有页面横向溢出，表格采用内部滚动。高对比、减少动态效果已在浏览器中检查。减少透明度使用实色回退，系统媒体查询的支持依浏览器版本决定。
- 浏览器将 OKLCH 色值转换为 sRGB 后，正文前景在亮/暗背景上的对比度为 20.16 / 19.27，次级前景为 4.76 / 7.66。以上为实色正文背景的令牌对比度，复杂图像下的局部叠加需随功能另验。 [测量值](screenshots/design-system/after/contrast.json)
- 截图均来自本地运行的生产构建，数据通过测试夹具模拟 GitHub 接口。截图不含真实私有论文或有效凭证。第一轮完整回归有一次 WebKit 拖动后页码等待超时，等高滚动布局完成后的第二轮完整回归全部通过。

| 场景 | 改造前 | 改造后 |
| --- | --- | --- |
| 总览亮色 | [Before](screenshots/design-system/before/overview-light.png) | [After](screenshots/design-system/after/overview-light.png) |
| 总览暗色 | [Before](screenshots/design-system/before/overview-dark.png) | [After](screenshots/design-system/after/overview-dark.png) |
| Reader | [Before](screenshots/design-system/before/reader-light.png) | [亮色](screenshots/design-system/after/reader-light.png) · [暗色](screenshots/design-system/after/reader-dark.png) |
| Settings | [Before](screenshots/design-system/before/settings-light.png) | [亮色](screenshots/design-system/after/settings-light.png) · [暗色](screenshots/design-system/after/settings-dark.png) |
| 筛选 | [Before](screenshots/design-system/before/filter-light.png) | [After](screenshots/design-system/after/filter-light.png) |
| 上传 | [Before](screenshots/design-system/before/upload-light.png) | [After](screenshots/design-system/after/upload-light.png) |
| arXiv | [Before](screenshots/design-system/before/arxiv-light.png) | [After](screenshots/design-system/after/arxiv-light.png) |
| 更多状态 | — | [文件夹](screenshots/design-system/after/folders-light.png) · [搜索](screenshots/design-system/after/command-light.png) · [编辑](screenshots/design-system/after/edit-light.png) · [删除确认](screenshots/design-system/after/delete-light.png) |
| 适配 | [窄窗](screenshots/design-system/before/overview-1024.png) · [移动](screenshots/design-system/before/overview-390.png) | [窄窗](screenshots/design-system/after/overview-1024.png) · [移动](screenshots/design-system/after/overview-390.png) · [大字号](screenshots/design-system/after/large-text.png) |

### 后续开发约束

新增页面使用 ApplicationShell、Main 与 .page-title，新增交互优先复用 components/ui。Tailwind 的 gap-1/2/3/4/6/8 对应上述 4pt 网格，圆角使用 rounded-sm/md/lg/xl。新增 CSS 通过语义令牌取值。业务坐标、可拖动尺寸、PDF 相机位置、图标光学校正和状态圆点可使用适合自身算法的数值。

新增内容容器采用实色 background/card，高密度信息以层级和留白分组。玻璃用于导航和小型浮层。避免表格行、统计卡和 PDF 正文的背景模糊，避免叠加第二套模糊、背景渐变和重阴影。操作按钮维持原有语义、快捷键与菜单位置，图标使用 Lucide。应用内自定义图标默认为 16px/1.75 描边，第三方 PDF 内部工具保留引擎的公开配置边界。

这些规则参考 Apple Design Skill 的 materials.md、typography.md、accessibility.md 和 dark-mode.md 原则，材质参数及四级圆角为 RoboPaper 的 Web 设计选择。 [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials) · [Apple Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
