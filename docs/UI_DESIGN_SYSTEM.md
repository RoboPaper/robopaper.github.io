# RoboPaper 设计系统

RoboPaper 使用 Shadcn Admin 语义组件和低饱和冷调。固定的抽象背景为导航和浮层提供环境色。高不透明度的主内容面板及实色表格、表单和 PDF 画布维持科研内容的可读性。

## 共享令牌

[theme.css](../src/styles/theme.css) 定义几何、颜色、材质和动效。[index.css](../src/styles/index.css) 提供基础层和同源字体。[refinement.css](../src/styles/refinement.css) 将令牌应用于外壳和公共组件。[reader.css](../src/styles/reader.css) 负责阅读分栏、页签和 PDF 正文的适配。

| 类别 | 令牌或映射 | 使用规则 |
| --- | --- | --- |
| 圆角 | `--ui-radius-4` / `rounded-sm` | 4px，复选框、标签、徽标和紧凑菜单行。 |
| 圆角 | `--ui-radius-6` / `rounded-md` | 6px，常规按钮、输入框、侧栏条目和页签。 |
| 圆角 | `--ui-radius-8` / `rounded-lg` | 8px，统计卡、表格和文件夹容器、下拉菜单、Select 和 Popover。 |
| 圆角 | `--ui-radius-12` / `rounded-xl` | 12px，导航与内容面板、Dialog、AlertDialog 和 Sheet。嵌套边界随内边距逐级收小。 |
| 间距 | `--space-{1,2,3,4,6,8}` | 4 / 8 / 12 / 16 / 24 / 32px。紧凑控件用 4–8px，行内与字段组用 8–16px，页面区块用 16–32px。 |
| 外壳 | `--shell-gutter`、`--header-height`、`--page-padding` | 10px 外边距与相邻面板留缝，64px Header。常规页面横向内边距为桌面 32px、移动端 16px。Reader 使用全宽工作区。 |
| 语义色 | `--background`、`--foreground`、`--card`、`--popover`、`--muted`、`--accent`、`--ring` | 基于 Shadcn 的明暗中性色。分类色用于小标记，状态、错误与评级保留各自含义。 |
| 边界 | `--border-width`、`--border-subtle` | 1px 常规边界。控件焦点、危险操作和选中状态使用各自的语义颜色或共享材质。 |
| 动效 | `--motion-fast`、`--motion-normal`、`--motion-slow`、`--motion-ease` | 150 / 180 / 200ms。默认 `cubic-bezier(.2, 0, 0, 1)`。悬停和选中主要通过颜色、背景和边界反馈。 |
| 图标 | `--icon-size`、`--icon-stroke` | 常规 Lucide 图标 16px、线宽 1.75。按层级使用 18px 或 20px，品牌标志与 PDF 引擎图标沿用各自尺寸。 |

4pt 网格用于容器、分组和交互布局。1px 细边框、图标光学校正、文字度量、控制器定位和 PDF 坐标随实际需要处理。

### 字体层级

使用系统无衬线和同站点提供的 Inter。正文采用 16px/24px，导航、表格和常规控件采用 14px/20px，次级元数据采用 12px/16px。分区标题采用 18px/24px，统计值使用等宽数字。Papers 和 Settings 共用页面标题样式，桌面 28px/36px、移动端 24px，字重 600。长标题、标签和文件夹在可用空间内换行或截断。表格可以局部横向滚动。

## 分层材质

| 层级 | 令牌 | 应用与行为 |
| --- | --- | --- |
| 0 · 全局背景 | `--workspace`、`--background-image`、`--background-overlay`、`--background-saturation` | `.app-background` 固定覆盖视口，定位居中，图片饱和度 85%。独立伪元素遮罩使用亮色 25%、暗色 30% 不透明度。图片失效或关闭时显示冷灰蓝实色底。 |
| 1 · 导航 | `--surface-navigation`、`--navigation-opacity` | 左侧导航采用 72% 不透明度、16px backdrop blur 和 115% backdrop saturate。统一斜向渐变、细边缘和内高光让背景明暗穿过导航。 |
| 2 · 论文内容 | `--surface-content`、`--content-opacity` | 右侧外层采用 95% 不透明度。论文表格、统计卡、文字、PDF 栅格与输入保持清晰。主内容及嵌套卡片无需额外背景模糊。 |
| 3 · 工具与交互 | `--surface-floating`、`--floating-opacity`、`--surface-hover`、`--surface-selected` | 菜单、Popover、下拉和 Header 采用 80% 浮层基色。独立浮层使用同一模糊参数，嵌套 Header 使用色调和高光避免重复模糊。导航选中项使用低对比边缘反光。Dialog、AlertDialog 和 Sheet 采用实色 popover。 |
| 光影 | `--edge-border`、`--edge-highlight`、`--edge-gradient`、`--surface-shadow`、`--shadow-panel`、`--shadow-float` | 亮/暗描边 28%/18%，内高光 20%/12%，环境光渐变峰值 6%/5%。面板阴影模糊 20px、浮层阴影模糊 24px，不透明度为 6–8%。 |

半透明颜色应用在背景层。文字、图标与 PDF 画布保持其原有透明度。较小的材料差异服务于空间层级，避免为页面业务卡片单独创建第二套模糊或阴影。

### 背景资源

六张 WebP 统一放在 `public/backgrounds/`，由静态站点提供同源资源。明暗默认背景由 `theme.css` 中两处 `--background-image` 控制。候选评估考虑导航透射感、内容及状态对比度和整体色彩。作者、原始图像、许可及优化文件见 [背景来源](../public/backgrounds/SOURCES.md)。

| 背景组 | 文件 |
| --- | --- |
| 浅色冷调 | [cool-light-1.webp](../public/backgrounds/cool-light-1.webp) · [cool-light-2.webp](../public/backgrounds/cool-light-2.webp) |
| 深色冷调 | [cool-dark-1.webp](../public/backgrounds/cool-dark-1.webp) · [cool-dark-2.webp](../public/backgrounds/cool-dark-2.webp) |
| 银灰极简 | [silver.webp](../public/backgrounds/silver.webp) |
| 蓝绿流体 | [teal.webp](../public/backgrounds/teal.webp) |

将 `--background-image` 设置为 `none` 可以使用纯色底验证面板、焦点和对比度。候选图片按需通过同源路径预览。

## 布局、组件与交互状态

- **外壳**　同一 ApplicationShell 组织 Overview、Reader 和 Settings。桌面导航与内容采用独立的 12px 圆角、同级边界、相同外距和上下对齐。主内容区域处理自己的滚动。Sidebar 沿用展开、折叠和宽度偏好，窄屏通过 Sheet 访问。
- **分隔与缩放**　Sidebar 保留拖拽热区、键盘箭头和双击复位。静止时只显示面板边界，悬停、拖拽和键盘聚焦时给出可见反馈。Reader 分隔条继续标记可调整的 PDF 与详情宽度。
- **Overview 与文件夹**　统计、表格及文件夹分组采用实色卡片和一致边界。筛选、排序、分页、选中与批量操作沿用 Shadcn/Radix 和现有业务规则。标题、作者、标签与状态保持清楚的层级。
- **Reader**　单栏、双栏、页签、排序与关闭、详情及全屏沿用原交互。Original、Night、Sepia 和 Auto 的正文配色作用于 PDF 栅格。阅读区、详情与操作栏通过表面和留白分组。
- **Settings 与表单**　共用 Main、页面标题和字段间距。连接、导入、上传、管理及确认对话框继续呈现忙碌、失败和成功状态。主要表单表面保持实色。
- **交互状态**　Hover、pressed、selected 和 focus-visible 使用共享材质或 `accent`、`muted`、`ring`。禁用状态保留可辨识的文字。危险操作使用 `destructive`。Radix 管理浮层焦点。

### 明暗和可访问性

浅色、深色和系统模式共用几何、字级和动作位置，并切换对应背景和语义色。当浏览器缺少背景模糊支持时，导航、内容与浮层回退为实色。减少透明度和高对比偏好进一步关闭背景图、表面渐变和模糊，高对比模式增强边界。`prefers-reduced-motion` 将动画、过渡和滚动动效降至最低。

## 冷调玻璃验收

对照线上基线 `a809e8c`，在相同主题和视口下采集当前 Overview、Folder View、Reader、PDF Night、Settings 和主要浮层。检查窄窗与宽屏的可见对齐和溢出、固定背景与内容滚动、侧栏拖拽与键盘反馈、放大后的文字和实色降级。在同一页面和固定主题下渲染候选，比较暗部细节、导航透射与正文对比度。默认选用 Ice Channel（cool-light-2）与 Ming Huang 银蓝阴影（cool-dark-2）。前者的斜向冰蓝光影较均匀，后者在暗色导航上提供清楚而克制的亮度变化。银灰褶皱的细节更明显，蓝绿流体的局部色彩更强，两者保留为候选。

[改造前](screenshots/cool-glass/before/) · [候选背景](screenshots/cool-glass/candidates/) · [改造后](screenshots/cool-glass/after/)

## 维护规则

新增页面使用 ApplicationShell、Main 和 `.page-title`，新增交互复用 components/ui。间距使用对应 Tailwind 档位或共享变量，圆角使用 `rounded-sm/md/lg/xl`。保留业务坐标、可拖动宽度及 PDF 相机位置的专用数值。适合高密度信息的表面优先使用实色，玻璃通过共享外壳和交互浮层呈现。保持快捷键、操作语义和菜单位置。 [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials) · [Apple Typography](https://developer.apple.com/design/human-interface-guidelines/typography)

## 上一轮外壳统一记录

上一轮外壳统一从 `307c18b` 开始，发布于 `a809e8c`。这段历史记录保留当时的 DOM、色彩和回归结果。在浏览器对同一视口采样，并逐项追踪公共组件、页面、弹窗、阅读器和样式表。 [原有源码](https://github.com/RoboPaper/robopaper.github.io/tree/307c18b) · [Before DOM 数据](screenshots/design-system/before/metrics.json)

| 范围 | 基线证据 | 整理目标 |
| --- | --- | --- |
| 整体外壳 | `refinement.css` 将 Sidebar 硬编码为 16px，内容容器的圆角依赖布局变体。1920×900 实测侧栏底部为 892px，内容底部约为 1146px，且内容面板没有外边框。 | 独立而一致的 12px 面板，等距边界，主内容自己处理滚动。 |
| Sidebar 拖拽 | `sidebar-resize.tsx` 在休止时绘制 1px 通长线，与实际面板边框形成双重分隔。 | 保留热区及全部操作，休止时只显示面板本身的边界。 |
| 形状与材质 | `theme.css` 的派生圆角为 8/10/12/16px，同时 `reader.css` 使用独立的圆角和胶囊。外壳与浮层分别采用 22px 与 24px 模糊。 | 统一 4/6/8/12px 形状与使用场景。用单一材质参数表达导航和紧凑浮层。 |
| 内容层级 | Overview 与 Settings 分别声明标题和页面留白，统计值、表头、设置表单及 Reader 页签有各自的细粒度尺寸。 | 共用页面标题与网格，内容内保持日期、作者和状态的层级。 |
| 组件状态 | 通用控件已具备 Shadcn 状态，但自定义 Reader 样式、顶部工具与侧栏使用各自的反馈时序。 | 集中状态与动效，保持键盘可操作，并尊重系统显示偏好。 |

### 上一轮浏览器验收

使用同一浏览器、固定视口及一致的浅色和深色偏好采集 Before/After。覆盖 Overview、Reader、Settings、筛选浮层、arXiv 导入和 PDF 上传。桌面宽屏、窄窗口和移动端同步检查面板边界、横向溢出及控件可用性。变更前后的浏览器证据见 [截图目录](screenshots/design-system/)。

#### 发布前验证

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


### 冷调玻璃实测记录

- 六张图均实际下载、优化并解码验证为 2560×1440 WebP，合计 153,658 字节。文件体积为 10.7–36.9 KiB，小于建议上限。平滑抽象图的压缩率较高。每个主题只请求一个默认背景，其余图片保留为候选静态资源。
- 同一 1440×900 页面分别渲染六张背景，在明暗主题下保存十二张候选截图。默认图片的最终截图包含总览、Reader、设置、上传、arXiv 和筛选浮层。宽屏、窄窗、移动窗口分别为 1920、1024 和 390px。
- 900px 高视口下，两侧面板顶部均为 10px、底部均为 890px、圆角 12px、边框 1px。390px 视口实测页面宽度为 390px。 [几何和背景路径](screenshots/cool-glass/after/measurements.json)
- Chrome 与 WebKit 全量回归通过 67 项，跳过两项重复截图和 WebKit 剪贴板检查。最后六项定向验证通过，覆盖 PDF 操作、对齐及键盘宽度调整、单张同源背景加载和高对比降级。TypeScript、ESLint、11 项单元检查及静态构建通过。
- 浮层保持原有 Radix 层级与焦点行为。PDF 缓存、页签切换和双栏拖拽由原有回归覆盖。本轮没有修改数据服务与 PDF 生命周期。

| 对比场景 | 之前 | 之后 |
| --- | --- | --- |
| 浅色总览 | [Before](screenshots/cool-glass/before/overview-light.png) | [After](screenshots/cool-glass/after/overview-light.png) |
| 深色总览 | [Before](screenshots/cool-glass/before/overview-dark.png) | [After](screenshots/cool-glass/after/overview-dark.png) |
| Reader | [Before](screenshots/cool-glass/before/reader-light.png) | [浅色](screenshots/cool-glass/after/reader-light.png) · [深色](screenshots/cool-glass/after/reader-dark.png) |
| Settings | [Before](screenshots/cool-glass/before/settings-light.png) | [浅色](screenshots/cool-glass/after/settings-light.png) · [深色](screenshots/cool-glass/after/settings-dark.png) |
| 背景选择 | — | [浅色默认](screenshots/cool-glass/candidates/light-cool-light-2.png) · [深色默认](screenshots/cool-glass/candidates/dark-cool-dark-2.png) · [蓝绿候选](screenshots/cool-glass/candidates/dark-teal.png) |

截图数据来自合成的 GitHub 接口夹具。此轮附件包含文字设计要求，背景选择按这些参数与实际截图判断。网页 CSS 材质为 Apple 原则的跨平台实现，图片素材署名和授权见资源目录。
