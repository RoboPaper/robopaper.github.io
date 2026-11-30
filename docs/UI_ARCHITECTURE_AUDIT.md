# RoboPaper 前端架构审查

## 审查版本

- 改造前基线为 RoboPaper 提交 `029a483493c680df9d17a09e88a6c1867dfd33c2`。下表行号均指向这个版本。 [改造前源码](https://github.com/RoboPaper/robopaper.github.io/tree/029a483493c680df9d17a09e88a6c1867dfd33c2)
- 在已有 upstream clone 中使用 `git cat-file -t` 和 `git show` 核实 `0b401cae16ef309cf79a1fe1638f46c4778f06fa`。该提交的 `package.json` 声明版本为 `2.2.1`，提供 MIT License。GitHub 上的 `v2.2.1` Release 标签指向 `0217f8cb73af66f3cbf4141d5e0d00e1c5c30434`。本次源码及本地浏览器基线继续锁定任务指定的完整 SHA。 [上游源码快照](https://github.com/satnaing/shadcn-admin/tree/0b401cae16ef309cf79a1fe1638f46c4778f06fa) · [官方 Release](https://github.com/satnaing/shadcn-admin/releases/tag/v2.2.1) · [官方演示](https://shadcn-admin.netlify.app/)

## 改造前证据与整改方案

| 范围 | 源码证据与影响 | 整改方案 |
| --- | --- | --- |
| 全局主题 | `src/main.tsx:1–2` 顺序加载 `shadcn.css` 和旧样式表。 `src/styles.css:1–71` 自行定义两套绿色变量、14px 根字号、全局前景和背景。 `src/shadcn.css:1–28` 仅导入 Tailwind theme 和 utilities，把 `--color-background`、`--color-foreground`、`--color-accent`、`--color-sidebar` 接到旧变量。shadcn 组件因此继承旧配色和根字号。 | 采用 upstream `src/styles/index.css` 和 `src/styles/theme.css`，恢复 Tailwind 基础层、`tw-animate-css`、`.dark`、原生 OKLCH 和 `0.625rem` 圆角基准。沿用 Light、Dark、System 偏好及 PDF Auto 所依赖的已解析主题。 |
| 通用组件 | `src/styles.css:72–87,105–110,206–238,328–345` 全局重设按钮、输入、链接与焦点，再定义 `.primary`、`.subtle`、表格、Tag、Status 和 Modal。Radix 控件可以提供键盘与焦点行为，自定义规则仍决定大部分尺寸、边框和交互颜色。 | 在调用点使用 shadcn Button、Input、Select、Checkbox、Badge、Dialog、Tabs、AlertDialog 等原生变体。删除旧通用类及深浅主题映射。业务 CSS 只处理论文列宽、树项、评级、PDF 栅格色彩和面板尺寸。 |
| Application Shell | `src/main.tsx:49–81` 使用纵向 `.app`、横跨站点的 Header 和顶部 Overview/Reader 导航。 `src/components/layout/header.tsx:7–12` 只有 `.topbar` 和 Overview 专用触发器。 `src/components/ui/sidebar.tsx` 已有 Sidebar 家族，路由与阅读布局仍独立拼装。 `src/components/layout/main.tsx:9–22` 的原生容器查询也受旧页面样式影响。 | 按 upstream `authenticated-layout.tsx`、`app-sidebar.tsx`、`header.tsx`、`main.tsx`、`layout-provider.tsx` 组织外壳。导航、产品名和连接入口使用 Sidebar 家族，Header 采用 `h-16`、SidebarTrigger、Separator、Search 和 ThemeSwitch。固定 Reader 共享原生外壳的布局语言。 |
| Overview | `src/pages/Overview.tsx:59–76,143–198` 使用旧标题、彩色指标、单选下拉、手写排序和各行 Edit/Open。TanStack Table 在第 104 行驱动数据模型，`.papers-table` 仍决定行高、表头及选中样式。Tag/Category 筛选没有 Tasks 的搜索、多选和计数。 | 以 `src/features/tasks/index.tsx`、`tasks-table.tsx`、`tasks-columns.tsx`、`data-table-row-actions.tsx`、`tasks-primary-buttons.tsx` 和共享 Data Table 源码迁移。采用原生标题层级、列头菜单、Faceted Filter、View Options、Pagination 和 Ellipsis。Folder View 使用同一筛选和排序结果，多分类论文可出现于多个目录。 |
| Explorer 与 Reader | `src/components/Explorer.tsx:58–86,94–141,144–223` 含实际的多级树、虚拟化、拖放和定位，展示依赖 `.side-row` 与绿色选中类。 `src/pages/Reader.tsx:92–175` 自建三栏、移动 Sheet、面板触发器与最小宽度。 | 以 Sidebar 样式渲染 Arborist 节点，保留树节点 ID、键盘定位和拖放契约。将同一套导航和树交给 Reader 左栏。保留 18/60/22 默认比例、重设、折叠和移动端 Sheet。切换布局或主题时让同一 PDF 实例继续使用现有加载生命周期。 |
| Inspector 与共享交互 | `src/components/Inspector.tsx:29–104` 使用旧搜索框、原生状态下拉、`details` 和自定义标签。 `src/components/Controls.tsx:10–51` 自定义状态、Tag、错误和 Dialog 内容。 | 使用 Command 入口、Separator、Badge、Button、DropdownMenu、Collapsible、Tooltip 和 ScrollArea 组织审阅栏。保留 0–5 星写入、标签、阅读状态、摘要、Markdown、链接与动作。星级可使用局部低饱和金色。 |
| Settings 与 Dialog | `src/pages/Settings.tsx:33–68` 用三张彩色图标卡片串联连接、外观、管理和导出。 `src/components/LibraryDialogs.tsx:13–25,132–165` 与 `src/components/PaperDialog.tsx:153–193` 通过旧 Modal 内容、按钮、字段和 segmented tabs 展示实际事务。 | 采用 upstream `src/features/settings/index.tsx` 的子导航加内容区，以及 `components/sidebar-nav.tsx` 和 `content-section.tsx` 的层级。迁入业务表单、Tabs、DialogHeader、DialogFooter 和删除确认，继续调用现有连接、验证及提交函数。 |
| Demo、开源角色与验证 | `src/main.tsx:73` 以全宽横幅标记示例库。 `docs/OPEN_SOURCE_ANALYSIS.md:15–38` 把 Papra 用于多项视觉表达并明确以 RoboPaper CSS 提供 shadcn tokens。 `docs/ARCHITECTURE.md:24` 同样确认自定义底层。 `docs/TEST_REPORT.md:5–35` 有真实业务回归与性能点测，缺少这一版本与上游同条件的等视口比较。 | 使用 Header 状态标记示例库，演示数据独立于 PAT 会话。更新开源文档和架构说明，保存 Upstream、Before、After 同条件截图并记录 DOM 算得样式。对 RT-2 分别测量冷启动、热打开和缓存路径。 |

## 迁移边界

- 在现有前端仓库采用源码级完整迁移。原版文件提供主题、外壳、页面结构和通用组件。RoboPaper 继续承载既有 GitHub Pages Hash 路由、认证会话、索引验证、Git Database 非强制提交、冲突处理、arXiv 工作流和 PDF 缓存。独立重构分支为 `refactor/shadcn-native-ui`。
- `package.json:19–43` 已锁定 EmbedPDF 3.4.0、TanStack Table 8.21.3、React Arborist 5.0.0、React Resizable Panels 4.27.0 和 Fuse.js 7.5.0。上游 Tasks 使用同一 TanStack Table v8 API。对 Category 或 Tag 等数组值应提供成员级 facet 值，确保同列可多选、不同列可叠加，并为每个成员正确计数。
- Shadcn Admin 是通用设计标准。Papra 提供文档上传交互参考，Open Paper 提供阅读工作台组织参考，Paperlib 提供元数据和星级交互参考，Paperthread 提供正文配色及进度参考。上游 MIT 版权声明继续随站点发布。
- 用示例数据验证 UI 与截图，通过隔离测试分支验证实际读写。以私有数据仓库正式分支记录、发布产物和浏览器请求检查为验收依据。对比 PDF 性能时分别记录导航、WASM、GitHub 下载、SHA-256 和首屏栅格。前版 5.9 秒与 19.2 秒来自单次、不同部署条件下的观察。
