# v9 Sidebar Account Footer & Brand Logo QA

日期：2026-12-12（Asia/Shanghai）
范围：Sidebar Footer 账户区、Theme/Settings 图标按钮、RoboPaper Logo。未提交、未推送、未部署。

## 1. 实际采用的 SVG

检查了 `public/` 下全部 SVG：

| 文件 | viewBox | 实际内容 | 是否采用 |
| --- | --- | --- | --- |
| `robopaper-icon.svg` | 96×96 | 图形标志，绿色 `#204D40` + 金色 `#D3B477`，无文字 | **Light 使用** |
| `robopaper-icon-dark.svg` | 96×96 | 同一图形标志，米白 `#F2EBDD` + 金色，无文字 | **Dark 使用** |
| `robopaper-horizontal-editable.svg` | 410×96 | 图形 + `<text>RoboPaper</text>`，完整横向字标 | 未使用 |
| `robopaper-horizontal-dark.svg` | 410×96 | 图形 + 米白 `<text>RoboPaper</text>` | 未使用 |

Sidebar 的品牌结构是「图形 mark + 独立 RoboPaper 文字 + Research workspace 副标题」。因此采用 **96×96 icon 文件**替换原来的 `R` 方块，保留旁边现有文字；不采用横向字标，避免重复显示 RoboPaper，也避免改变现有文字排版。

- Light：`/robopaper-icon.svg`
- Dark：`/robopaper-icon-dark.svg`
- 两套 SVG 通过 `.dark` 切换，不使用 invert/filter，不重绘、不修改比例。
- URL 使用 `import.meta.env.BASE_URL` 拼接，不带 `public`，兼容当前 Vite `base: '/'` 和 GitHub Pages 部署。
- Sidebar 与移动端 `MobileBar` 共用同一个 `Brand` 组件；`index.html` 的 boot 图标原本已使用 `robopaper-icon.svg`，无需另建 Logo。

浏览器实测：两张图片 `naturalWidth/naturalHeight = 96×96`，请求均 200，无 404；Light 品牌区域包含 `#204D40` 图形，Dark 品牌区域包含 `#F2EBDD` 图形，主题切换显示正确。

| Logo Before | Logo Light After | Logo Dark After |
| --- | --- | --- |
| ![before](before/brand-light-1440.png) | ![light](after/brand-light-1440.png) | ![dark](after/brand-dark-1440.png) |

## 2. Sidebar Footer

旧布局已删除：不再有独立的 Theme 文字按钮、Settings 文字按钮、`v1-sidebar-utility-group` 占位或 `.v1-profile-chevron`。

新结构：

```text
.v1-sidebar-footer
└── .v1-account-footer
    ├── a.v1-profile
    │   ├── .v1-avatar (CH)
    │   └── .v1-profile-copy
    │       ├── chuankepang
    │       └── Private library connected
    └── .v1-account-actions
        ├── ThemeSwitch (32×32, icon only)
        └── Settings (32×32, icon only)
```

尺寸与对齐实测：

- 账户行：`display:flex; align-items:center; gap:8px; width:100%; min-width:0`。
- 账户信息：`flex:1; min-width:0`；头像 30×30，用户名/状态在 `min-width:0` 容器内。
- 操作组：`flex:0 0 auto; margin-left:auto; gap:6px`，实测宽 70px。
- 两个按钮均 **32×32px**，图标 **17px**，统一 **9px** 圆角、透明背景。
- 1440 下：账户信息 184px，按钮组 70px，按钮右边缘 303，与 Sidebar 内容右对齐；用户名与按钮组之间有 8px 空隙，无重叠。
- 最小宽度 248px 下：账户信息 140px，用户名 94px 完整显示；辅助描述按预期截断，按钮不缩、不挤压，页面无横向溢出。
- 390px 移动抽屉：按钮组位于 x=235–305，账户信息到 227，仍在同一行。

视觉与交互：

- 默认透明背景；hover 使用现有 `--surface-hover`，实测从 `rgba(0,0,0,0)` 变为 `rgba(245,244,240,.06)`。
- active 有 `scale(.94)` 轻按压反馈。
- focus-visible 使用 2px 现有 accent 焦点环。
- Settings 激活时使用现有 `--v1-accent-soft` 和 `aria-current="page"`。
- Footer 高度从旧的两行 99px 降为 **49px**；Reader Mini Card 与 Footer 之间保持 6px 间距。

| Footer Before | Footer Light After | Footer Dark After |
| --- | --- | --- |
| ![before](before/footer-light-1440.png) | ![after](after/footer-light-1440.png) | ![after](after/footer-dark-1440.png) |

## 3. Theme / Settings 图标与 Tooltip

### Theme

- 只显示图标：Light 为 Sun，Dark 为 Moon；图标随当前 resolved theme 切换。
- `aria-label="Toggle theme"`。
- 保留原有 Light / Dark / System 菜单和主题持久化；菜单在按钮上方展开，避免底部越界。
- Tooltip：`Theme: Light · Change theme`（Dark 下同步为 `Theme: Dark · Change theme`），说明当前模式。
- 原有 `Toggle theme` 可访问名称保留，兼容现有 E2E。

### Settings

- 只显示 Gear 图标；`aria-label="Settings"`。
- Tooltip：`Settings`。
- 点击仍跳转 `#/settings`，路由和 Settings 页面未改动。
- Settings 页下图标保留 `aria-current="page"` 激活态。

Tooltip 截图：

- [Theme Light Tooltip](after/tooltip-theme-light-1440.png)
- [Theme Dark Tooltip](after/tooltip-theme-dark-1440.png)

## 4. Reader Mini Card

保持上一轮结构：Mini Card 位于 `.v1-sidebar-scroll` 之外、Footer 之前，仅 Reader 路由且存在有效论文时显示。

- 1440 Reader：nav scroll 底部 692.7，Mini Card 698.7–804，Footer 810–859，无重叠。
- 1920 Reader：nav scroll 底部 872.7，Mini Card 878.7–984，Footer 990–1039，无重叠。
- 390 Reader：Mini Card 按上一轮规则隐藏；移动抽屉只保留账户 Footer，导航仍独立滚动。
- Overview / Library：不显示 Mini Card，账户 Footer 保持一致。
- Reader 数据仍来自 `selected ?? openTabs[0] ?? lastPaper`，复用 `NowReadingCard`，没有新增状态。

| Reader Light 1440 | Reader Dark 1440 |
| --- | --- |
| ![light](after/reader-light-1440.png) | ![dark](after/reader-dark-1440.png) |

## 5. 分辨率与截图

### Overview

| 视口 | Light | Dark |
| --- | --- | --- |
| 1440×900 | [after](after/overview-light-1440.png) | [after](after/overview-dark-1440.png) |
| 1920×1080 | [after](after/overview-light-1920.png) | [after](after/overview-dark-1920.png) |
| 390×844 | [after](after/overview-light-390.png) | [after](after/overview-dark-390.png) |

### Reader

| 视口 | Light | Dark |
| --- | --- | --- |
| 1440×900 | [after](after/reader-light-1440.png) | [after](after/reader-dark-1440.png) |
| 1920×1080 | [after](after/reader-light-1920.png) | [after](after/reader-dark-1920.png) |
| 390×844 | [after](after/reader-light-390.png) | [after](after/reader-dark-390.png) |

### Sidebar

- [Light 1440](after/sidebar-light-1440.png) / [Dark 1440](after/sidebar-dark-1440.png)
- [Light 1920](after/sidebar-light-1920.png) / [Dark 1920](after/sidebar-dark-1920.png)
- Mobile drawer：[Light 390](after/mobile-drawer-light-390.png) / [Dark 390](after/mobile-drawer-dark-390.png)
- 最小宽度：[248px Footer](after/footer-light-min248.png)

Before 截图在 `docs/qa/v9/before/`。

## 6. 修改文件

本轮源码修改：

- `src/components/layout/app-sidebar.tsx`
- `src/components/theme-switch.tsx`
- `src/styles/v1.css`
- `docs/qa/v9/**`

工作区仍保留上一轮未提交的 `src/components/v1/PageHeader.tsx`、`src/pages/Overview.tsx` 和 `docs/qa/v8/**`，未回滚、未提交。

## 7. 测试

- `pnpm check`：通过
- `pnpm lint`：通过
- `pnpm test`：27 passed
- `pnpm build`：通过
- `pnpm exec playwright test --config=playwright.design.config.ts tests/design.spec.ts --project=chromium`：8 passed
- `pnpm e2e`：106 passed, 12 skipped（Chromium + WebKit）
- 针对性浏览器检查：Logo 双主题/96×96/无 404；账户行 1440、1920、390、最小 248px；Theme Tooltip 与菜单；Settings Tooltip 与路由；Reader Mini Card 与 Footer 不重叠；主题切换与持久化。
