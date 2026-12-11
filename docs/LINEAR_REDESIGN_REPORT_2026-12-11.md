# Linear 重设计实施报告（2026-12-11）

## 结论

HANDOFF 中的未完成项全部收口，并在此基础上把 RoboPaper 主站从 Premium Glass 重构为 Linear 视觉语言：全出血布局、48px Header、248px / 56px 双态侧栏、发丝线分隔、靛蓝强调色、平板卡片、克制的半透明，以及本地生成的双主题氛围背景。导航互斥、背景更换、内容/背景融合、卡片密度、搜索高度、测试与部署链路均已完成。

- 主站：<https://robopaper.github.io/>
- 构建：`pnpm build`（主站 + `dist/new-web` 合并产物）
- 视觉回归：Chromium / WebKit 全绿；Firefox 受本机浏览器启动崩溃影响，见“限制”。

## 用户修正如何落实

| 反馈 | 实现 |
| --- | --- |
| 展开文字菜单和折叠图标栏不能同时出现 | `AppSidebar` 改为条件渲染：`collapsed ? <IconRail/> : <div className="navigation-panel">`。展开时 DOM 中图标轨道数量为 0；折叠时文字面板数量为 0。旧的“黑色轨道 + 文字菜单”两列网格已删除。 |
| 透明度/玻璃感不足 | 侧栏 55% / Header 62% / 内容 35%（深色 52% / 58% / 55%），`blur(24–28px) saturate(120%)`；卡片保持实色，避免正文发灰。融合度通过像素差验证（见下）。 |
| 背景图没换 | 新增 `linear-atmosphere-light.webp`（13KB）与 `linear-atmosphere-dark.webp`（15KB），2560×1440 本地生成，替换默认背景；旧图保留可选。 |
| 背景与内容像两张皮 | 内容壳改为 35%–55% 半透明 + 大半径 blur，背景在正文区可见但不抢字；侧栏/内容交界使用 1px 线而非色块。实测融合差异（隐藏背景前后对比）：全页平均像素差 1.61，29.2% 像素差 >2；无卡片的画布区域 4–5 级、局部最大 7.7 级。 |
| 玻璃/边缘反射 | 保留在导航、Header、Dialog、Reader 小控件：1px `--edge-border` + 顶部 1px 内高光；不再给每张卡片加折射或 pointer 光晕。 |
| 卡片太大、内容太少 | Library 紧凑模式内距 14×16px，隐藏摘要/页脚，只留标题、作者、状态；容器查询 820px 起两列，1920 三列。 |
| 搜索框过高 | Header 搜索 32px，首页主搜索 44px；不再出现 56px 巨框。 |
| 最后按 Linear 风格改 | 见下一节；颜色、圆角、字体、动效、阴影全部重写为 Linear 语言。 |

## 视觉结果

### 布局

- 外壳全出血：`--shell-gutter: 0`，侧栏与内容都贴边、贴顶、贴底，不再有 12px 外框和 18px 大圆角。
- Header 48px，底部 1px 线；内容区独立滚动，Header 不随内容移出。
- 侧栏 248px（可拖 190–360px），折叠 56px；移动端 288px 抽屉。
- 内容：Overview 最大 1100px，Library/Settings 1240px；桌面 36px 内边距。

### 颜色与材质

| 语义 | Light | Dark |
| --- | --- | --- |
| 画布 | `#f5f5f7` | `#08090a` |
| 卡片 | `#ffffff` | `#0f1012` |
| 浮层 | `#ffffff` | `#141519` |
| 正文 | `#18181b` | `#f7f8f8` |
| 次要文字 | `#6b6f76` | `#8a8f98` |
| 强调 | `#5e6ad2` | `#8b93e8` |
| 边框 | 9% 黑 | 8.5% 白 |

阴影只保留在 Dialog / Menu / Reader 工具；卡片用 1px 边框和深色内高光分层。深色主按钮为浅薰衣草底 + 深色字（6.93:1），避免白字压浅紫。

### 字体

Inter / 系统栈；正文 15/24，UI 13/20，元数据 12/16；标题 600、字距 `-.022em`；图标 Lucide 1.6 描边。首页 Hero 使用从 100% 到 60% 前景色的渐变裁切，强制配色和打印时回退实色。

### 导航

- 展开：品牌行 + Collections 树 + Tags + Settings + 账户；顶部 `Collapse navigation`。
- 折叠：56px 轨道，品牌图标、Library/Settings、`Expand navigation`、账户。
- 拖拽：Pointer Capture、方向键 16px / Shift 64px、Home/End、双击复位、`rp:navigation-width` 持久化、损坏值回退 248。
- 平板宽度自动折叠，Header 触发器可临时展开；移动端只渲染抽屉。
- 拖拽与切换不做宽度过渡，内容宽度实时跟随指针。

### 背景

- 浅色：冷白画布（平均 RGB 239/239/252）、左上淡靛蓝雾光、右下淡紫与天蓝，内容壳 35% 白让画布呈 245–249，卡片保持 255，形成“有空气感的白纸”。
- 深色：近黑蓝画布（平均 RGB 17/18/34），左上靛蓝、右下深紫，颗粒抑制 banding。
- 单层固定、`cover`、静态；无 Canvas/WebGL/视频/远程请求/指针跟随。同主题只请求一张图。

## 关键修复

1. **双击复位失效**：根因不是事件没触发，而是侧栏宽度 200ms 过渡导致双击时把手仍在移动，点击坐标落空。Linear 外壳改为 `transition: none` 后，键盘/拖拽/双击都即时生效，测试恢复。
2. **轨道宽度 55 vs 56**：56px 是包含 1px 右边框的盒宽，`getBoundingClientRect().width` 为内容盒 55px。断言改为检查轨道起点 0、内容起点 56，并允许 55 的内容盒。
3. **容器查询列数抖动**：视口改变后容器查询需要一帧稳定；测试改为 `expect.poll`，不降低期望值。
4. **深色 destructive 按钮**：`text-white` 压 `#f97066` 只有 2.9:1；新增 `--destructive-foreground`，深色用 `#1a0b08`，达到 6.4:1。
5. **渐变标题在强制配色/打印下消失**：增加 `forced-colors` / `print` 回退为 `CanvasText`。
6. **对比度审计偶发被残留遮罩挡住**：Escape 后等待 dialog/listbox 从 DOM 移除，审计稳定通过。
7. **“Library” 标题严格模式冲突**：空库同时有 `Library` 与 `Your library is empty.` 两个标题，测试改为 `exact: true`。

## 截图

目录：`docs/qa/linear-2026-12-11/`（Chromium，1440×1000，除注明外）。

### Overview

![Overview light](qa/linear-2026-12-11/overview-light.png)
![Overview dark](qa/linear-2026-12-11/overview-dark.png)

1920 宽度：

![Overview 1920](qa/linear-2026-12-11/overview-light-1920.png)

### Library

![Library light](qa/linear-2026-12-11/library-light.png)
![Library dark](qa/linear-2026-12-11/library-dark.png)

### Settings

![Settings light](qa/linear-2026-12-11/settings-light.png)
![Settings dark](qa/linear-2026-12-11/settings-dark.png)

### Reader

![Reader light](qa/linear-2026-12-11/reader-light.png)
![Reader dark](qa/linear-2026-12-11/reader-dark.png)

### 导航三态

![Expanded navigation](qa/linear-2026-12-11/nav-expanded.png)
![Collapsed rail](qa/linear-2026-12-11/nav-collapsed.png)
![Resized navigation](qa/linear-2026-12-11/nav-resized.png)

### 移动端

![Mobile overview](qa/linear-2026-12-11/mobile-overview-light.png)
![Mobile drawer](qa/linear-2026-12-11/mobile-drawer.png)

## 验证

全部在 `dist` 预览（`http://127.0.0.1:4173`）上、针对隔离的 GitHub mock 库运行。

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型 | `pnpm check` | 通过 |
| Lint | `pnpm lint` | 通过 |
| 单元 | `pnpm test` | 4 文件 / 27 测试通过 |
| 主站 E2E | `pnpm e2e`（Chromium + WebKit） | 106 通过，12 跳过，0 失败 |
| Premium Glass 回归 | `playwright.premium.config.ts`（Chromium + WebKit） | 12/12 通过 |
| 视觉系统 | `playwright.visual.config.ts`（Chromium + WebKit） | 9 通过，1 跳过 |
| new-web 隔离 | `playwright.new-web.config.ts`（Chromium + WebKit） | 12/12 通过 |
| 合并构建 | `pnpm build` | 通过，`dist/new-web` 存在 |

### 对比度（Token 级）

| 主题 | 正文/卡片 | 次要文字/卡片 | 主按钮 |
| --- | --- | --- | --- |
| Light | 17.72 | 5.05 | 4.70 |
| Dark | 17.89 | 5.86 | 6.93 |

### 性能（本地预览，连接 mock 库）

- FCP 132ms，DOMContentLoaded 168ms，load 169ms。
- 首页传输 290KB（JS 202KB、CSS 61KB、字体 25KB、图片 2.3KB + 背景 13KB）。
- 背景图请求 1 次、46ms；JS heap 约 10MB。
- 无持续 rAF 循环；低性能/触屏降级为静态材质；`prefers-reduced-transparency` 关闭背景与 blur。

## 部署与生产验证

- 最终代码提交：`8f79cf4`（`main`），GitHub Pages 工作流 `Deploy GitHub Pages` 运行 `48777732178` 成功；此前 `02e8b77` / `2af7c04` 的部署同样成功。
- 生产 CSS 已包含 `linear-atmosphere` 与 `navigation-panel`；`/backgrounds/linear-atmosphere-light.webp` 返回 `200 image/webp`，线上文件 SHA-256 与本地 `2a1fc13d…7bcf` 一致。
- 在 `https://robopaper.github.io` 上直接运行 Premium Smoke（Chromium）：
  - “renders all workspace pages in both appearances” 通过；
  - “resizes the menu with bounds, keyboard, pointer capture and remembered collapse” 通过。
- 生产站页面、主题、导航互斥、背景与拖拽行为与本地 `dist` 一致。

## 限制

- **Firefox**：本机 Playwright Firefox 159 在 `browser.newPage()` 即崩溃（`about:blank` 也一样），与页面代码无关；Chromium / WebKit 全绿。部署工作流不跑浏览器测试，不受影响。
- 默认主题仍是 **Light**（沿用上一轮“新访客默认浅色”的决定）；Dark 跟随系统或手动切换。如需改成深色默认，只需调整 `public/theme-init.js` 与 `ThemeProvider` 的 fallback。
- 背景图为程序化生成，不含摄影素材；如希望更“摄影感”的 Linear 氛围，可在不改布局的前提下替换同名 WebP。
- 侧栏展开/折叠是即时切换，没有宽度补间；这是为了拖拽跟手和避免测试/视觉抖动，若需要动画可只给 `width` 加 120ms 过渡。

## 变更文件

- 设计层：`src/styles/theme.css`、`linear.css`（新）、`navigation.css`（新）、`materials.css`、`background.css`、`refinement.css`、`home.css`、`papers.css`（新）、`motion.css`、`index.css`、`reader.css`。
- 布局：`app-sidebar.tsx`、`icon-rail.tsx`（新）、`application-shell.tsx`、`sidebar-resize.tsx`、`navigation-size.ts`（新）、`PaperCard.tsx`（新）、`WorkspaceBackground.tsx`（新）、`use-visual-environment.ts`（新）。
- 其他：`src/main.tsx`、`index.html`、`public/boot.css`、`public/theme-init.js`、`public/backgrounds/*`。
- 测试：`premium-glass.spec.ts`（新）、`ui.spec.ts`、`home-navigation.spec.ts`、`visual-system.spec.ts`。
- 文档：本文件、`UI_DESIGN_SYSTEM.md`、`public/backgrounds/SOURCES.md`、`docs/qa/linear-2026-12-11/`。

`apps/new-web/`、`src/services/`、`src/app/workspace.tsx`、论文数据与 PDF 路径均未改动。