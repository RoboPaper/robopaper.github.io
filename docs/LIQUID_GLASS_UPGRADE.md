# Liquid Glass UI & Motion 升级记录

日期：2026-12-10。范围为现有 RoboPaper 文献管理界面的视觉与交互细节；业务模型、论文数据、持久化方式、GitHub Pages 部署和 PDF 阅读功能不变。

## 审查结果与方案

审查了应用路由、ApplicationShell / Sidebar / Explorer、Overview 表格与筛选、Settings、基础 UI、PaperDialog、Reader 与 PdfReader，以及主题、偏好存储和 CSS 入口。项目已经具备 Radix/Shadcn、语义 Token、LiquidGlassSurface、同源背景及 EmbedPDF；原有设计的不足在于蓝灰色偏重、主面板与控件层次较平、动效规则分散、Collection 名称可出现文字选择指针。

沿用这些组件建立三类材质：导航/弹层玻璃、轻工具条、实体内容表面。采用 Deep Navy + Arctic Teal，保留品牌标识和用户标签颜色。未新增页面、视图、笔记、AI 或科研项目模块；测试数据只存在于隔离的测试接口中，生产应用不填充示例论文。

## 实际修改

- `theme.css` 合并原有分散 Token，集中管理深浅色、材质、圆角、间距、字体、层级及 Motion。
- `glass.css` / `refinement.css` / `motion.css` 分别负责材质、布局和动效，复用现有 Button / Input / Dialog / Popover / Select / Tabs / Skeleton，不创建平行组件体系。
- 新增 `SidebarNavigation`：同一选中表面在 Overview / Reader 之间通过 transform 移动；原链接、焦点与路由不变。
- 新增 `useGlassLighting`：一个委托监听，仅在桌面适用玻璃表面移动局部高光，最多每帧一次 CSS Variables 更新，不通过 React 更新鼠标位置。
- Collection 行、图标、名称和展开按钮使用普通箭头；内联重命名输入框保留文字光标。使用已有 Radix Collapsible 实现短促展开与收起。
- 左右主面板统一 18px 圆角和 12px 外距；按钮 10px、输入与工具条 12px、浮动窗口 20px。
- 默认深色，仅影响没有保存主题偏好的新访问。新增 CSP 允许的同源 `theme-init.js`，首绘前恢复已保存的 Light / Dark / System。
- 28 秒 CSS 环境光、180ms 按压与 Hover、240ms 导航/页面过渡、低对比 Skeleton。移动端关闭环境动画；Reader 中暂停环境动画。
- PDF 内容不进行模糊、折射或装饰动画；复用现有工具栏和少量控件的边缘折射，保留常驻目录/缩略图、紧凑单行工具与 PDF 主题跟随。
- 表格保持原有功能和信息密度，明确 Hover / Selected / Sorted 状态；标签改为按单词优先换行。

完整规范见 [UI_DESIGN_SYSTEM.md](UI_DESIGN_SYSTEM.md)。

## 浏览器与视觉验收

以生产构建运行 Chromium、WebKit、Firefox。截图包含 Overview、Reader、Settings、筛选浮层、全局搜索、Add paper、arXiv Import、浅色/深色、高对比，以及 390 / 1024 / 1280 / 1440 / 1920px 视口。

[改造前](screenshots/liquid-motion/before/) · [改造后](screenshots/liquid-motion/after/)。对比截图在页面动画完成后采集；环境动画与交互本身另以正常动态设置测试。

审查中修正了标签断词、手机搜索按钮截断和截图中间帧。手机搜索保留可访问名称，显示为独立图标。生产 CSS 检查还修正了 backdrop-filter 前缀声明顺序，避免 Firefox 的标准重置被前缀优化删掉。WebKit 搜索 Escape 测试增加了“输入框已获得焦点”的等待；导航功能本身无需特殊分支。上传、arXiv 版本确认、筛选和编辑均通过隔离 GitHub API 测试，不向私人论文库写入测试内容。

### 可读性

浏览器解析实际 CSS Token 后，与对应内容底色计算 WCAG 对比度：

| 组合 | Dark | Light |
| --- | --- | --- |
| 正文 / Card | 15.19:1 | 13.45:1 |
| 次要文字 / Card | 8.12:1 | 5.67:1 |
| 主按钮文字 / 主色 | 8.32:1 | 5.84:1 |

均超过 4.5:1。结果是语义 Token 的对比检查，透明叠加背景仍由深浅色截图辅助验收，不宣称覆盖所有可能背景的自动认证。

## 验证结果

- `pnpm check`、`pnpm lint`、`pnpm build`：通过。
- `pnpm test`：11 项单元测试通过。
- 最终三浏览器全量回归：**135 passed / 15 skipped**（约 4.3 分钟）。条件跳过包含截图专用用例、浏览器限定的剪贴板、强制配色和全屏验证；截图用例另行显式运行。
- 最后一轮标准 CSS filter 前缀修正后，另外复查 Firefox 阅读、精确位置恢复、强制配色、紧凑工具栏和目录常驻：5 项通过。
- Chromium 最终截图审查 2 项通过，覆盖两套主题、主要页面、浮层及不同窗口尺寸，审查页面无运行时错误。
- 浏览器模拟完整验证了本地 PDF 上传提交和 arXiv 元数据确认/版本导入，不是只验证按钮能打开。
- 生产构建只有依赖包原有的 `use client` 指令提示，无构建错误；没有添加生产依赖。

### 双文档滚动性能

同一台机器、同为深色与正常动态设置，串行测量：2 份各 120 页、各 8 MiB 的合成 PDF；右栏 35 次滚动；每组 149 个帧间隔。该小样本用于同机对照，不代表所有设备的帧率保证。

| 浏览器 | 改造前 median / p95 ms | 最终 median / p95 ms | 首次栅格 ms |
| --- | --- | --- | --- |
| chromium | 16.70 / 16.70 | 16.70 / 16.80 | 1520 → 1514 |
| webkit | 17.00 / 18.00 | 17.00 / 18.00 | 1552 → 1595 |
| firefox | 8.34 / 75.02 | 8.34 / 58.34 | 1317 → 1322 |

Chromium 和 WebKit 的 p95 基本保持；Firefox 在未降级时曾达到 91.66ms。仅关闭工具栏 blur 的对照为 83.42ms，全实色对照为 58.64ms。最终采用 Reader 范围的厚材质与正确标准 filter 重置，实测 58.34ms，同时保留其他页面的玻璃。没有为了压低数值而改写 PDF 虚拟化、降低文档页数或隐藏工具。

Firefox 快速滚动长 PDF 仍存在长尾掉帧，未宣称消除；这是本轮保留的性能边界。三浏览器的 PDF 栅格节点均保持有界（本次为 4 / 6），纸张容器 filter 为 none、opacity 为 1。原始报告与 Chromium 折射对照图见 [性能证据](screenshots/liquid-motion/performance/)。

## 降级与已知边界

- WebKit 使用 CSS 玻璃；Firefox 的 Reader 使用更厚实的材质关闭导航和工具栏 blur，以降低快速滚动的合成成本。其他页面仍使用 CSS 玻璃。SVG 边缘折射仅在支持的 Chromium 小控件上启用。Edge 未单独安装测试。
- `prefers-reduced-motion` 关闭自定义动画和鼠标光照；减少透明度、高对比及 forced-colors 使用实色材质，保留键盘操作与选择反馈。
- 减少透明度查询的支持随浏览器而异；不支持 backdrop-filter 时另外提供实色 fallback。
- 原有文献导入、模型、数据和 PDF 引擎未改动。本轮导入验证使用模拟的 Actions 结果，未对真实私人库发起线上导入。

## 变更文件清单

新增：

- `public/theme-init.js`
- `src/components/layout/sidebar-navigation.tsx`
- `src/hooks/use-glass-lighting.ts`
- `src/styles/motion.css`
- 本记录与 `docs/screenshots/liquid-motion/` 对比、审查和性能证据。

调整：

- 入口与主题：`index.html`、`src/main.tsx`、`src/context/theme-provider.tsx`、`src/components/theme-switch.tsx`。
- 导航与表格：`src/components/Explorer.tsx`、`src/components/layout/app-sidebar.tsx`、`src/components/layout/header.tsx`、`src/components/data-table/toolbar.tsx`、`src/components/Controls.tsx`。
- 材质与阅读：`src/components/LiquidGlassSurface.tsx`、`src/components/PdfReader.tsx`、`src/pages/Settings.tsx`、`src/styles/theme.css`、`src/styles/glass.css`、`src/styles/refinement.css`、`src/styles/reader.css`。
- 基础组件：`src/components/ui/button.tsx`、`dialog.tsx`、`sidebar.tsx`、`skeleton.tsx`。
- 文档与验证：`docs/UI_DESIGN_SYSTEM.md`、`tests/ui.spec.ts`、`tests/spatial-bench.spec.ts`。
