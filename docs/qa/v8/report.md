# v8 局部 UI 精修 QA

日期：2026-12-12（Asia/Shanghai）
范围：Overview / Sidebar / Reader Sidebar 局部调整，不提交、不推送、不部署。

## 1. Overview Now Reading 状态

### 现状核对

当前源码中，Overview 的 `Continue reading` 卡片头右侧只有最近阅读日期，并没有独立的 `No paper open` Badge。页面中唯一可见的 `No paper open` 位于 Overview 页头右侧的 Now Reading 空快捷入口（`NowReadingShortcut` 的 empty state）。

因此本次删除的是承载该冗余状态的 **Overview 页头空快捷入口**，而不是大卡片里的论文信息：

- 删除前：页头右侧出现 `NOW READING / No paper open`，与下方 `Continue reading` 大卡片语义重复。
- 删除后：仅保留 Search papers 与 Add paper；空快捷入口不再渲染。
- `Continue reading` 大卡片的标题、日期、论文标题、作者/年份、进度、`Resume reading` 全部保留。
- 没有可继续阅读论文时，`Continue reading` 卡片原有的空状态逻辑仍在；Library 页头行为未改。

实现上通过 PageHeader 的可选 `showReaderShortcut` 开关，仅 Overview 关闭该入口：

- `src/components/v1/PageHeader.tsx:6-23`
- `src/pages/Overview.tsx:34`

前後对比（Light / 1440）：

| Before | After |
| --- | --- |
| ![before](before/header-light-1440.png) | ![after](after/header-light-1440.png) |

## 2. Sidebar Footer 工具组

原来的 Theme 是 36×36 图标按钮，Settings 是 `flex:1` 的导航项，两者高度、宽度、圆角、材质和视觉权重都不一致。

调整为 `.v1-sidebar-utility-group`：

```css
display: grid;
grid-template-columns: repeat(2, minmax(0, 1fr));
gap: 6px;
```

统一结果（1440 / 1920 实测）：

- Theme / Settings 均为 `128×38px`（1440、1920 下一致），等宽。
- 统一 12px 圆角、1px `--v1-hairline` 边框、柔和 Glass 底色与内侧高光。
- 图标 15px，左侧对齐；文字 0.70rem，`white-space: nowrap`，实测 `scrollWidth == clientWidth`，不截断。
- Theme 显示当前模式 `Light` / `Dark` / `System`，图标随主题切换；下拉菜单仍提供 Light / Dark / System。
- Settings 保留路由与 `aria-current="page"` 激活态；hover / active / focus-visible 与按钮体系一致。
- 下方 Workspace profile 行未改动。

前後对比：

| Light before | Light after |
| --- | --- |
| ![before](before/footer-light-1440.png) | ![after](after/footer-light-1440.png) |

| Dark before | Dark after |
| --- | --- |
| ![before](before/footer-dark-1440.png) | ![after](after/footer-dark-1440.png) |

## 3. Sidebar Active 竖线

根因是 `src/styles/v1.css` 中的装饰伪元素：

```css
.v1-nav-item[data-active='true']::before {
  content: '';
  position: absolute;
  inset-block: 9px;
  inset-inline-start: 0;
  width: 2px;
  ...
}
```

已完整移除该规则。原有 active 背景渐变、内阴影、文字/图标色、hover、间距和尺寸均保留；浏览器实测 active item 的 `::before content` 为 `none`，背景与 inset shadow 仍存在。Settings 工具按钮不再复用 `.v1-nav-item`，因此不会带入旧竖线。

## 4. Reader Sidebar Now Reading Mini Card

- 位置：`src/components/layout/app-sidebar.tsx:51-53`，位于整个 `.v1-sidebar-scroll`（导航 + Collections）之后、`.v1-sidebar-footer` 之前。
- 只在 `page === 'reader'` 且存在有效论文时渲染；无有效论文不显示假卡片。
- 数据：继续使用 `selected ?? openTabs[0] ?? lastPaper` 找到当前论文，复用现有 `NowReadingCard`；实时阅读页从 `w.readerView` 读取，其他情况读取已保存的 `reading_progress.page`，没有新增第二份 Reader 状态。
- 内容：Now reading、论文标题（2 行截断）、Page X / Y、百分比、真实进度条；没有重复 Resume 按钮。
- 紧凑样式：`.v1-sidebar-reader-card .v1-now-card`，1440 实测卡高 91px。
- 卡片在滚动区外，Collections 再长也不会把卡片卷走；1440 实测 scroll 区底部 642.9，卡片 658.9–750，footer 760 起，无重叠。
- 窄屏（≤760px）隐藏 mini card，避免挤压移动端导航与 footer；移动端抽屉工具组仍正常。

Reader 侧栏前後：

| Light before | Light after |
| --- | --- |
| ![before](before/sidebar-light-1440.png) | ![after](after/sidebar-light-1440.png) |

## 5. 文件清单

- `src/components/layout/app-sidebar.tsx`
- `src/components/theme-switch.tsx`
- `src/components/v1/PageHeader.tsx`
- `src/pages/Overview.tsx`
- `src/styles/v1.css`
- `docs/qa/v8/**`（本报告与截图，新增）

## 6. 截图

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

### 局部

- Sidebar：[Light 1440](after/sidebar-light-1440.png) / [Dark 1440](after/sidebar-dark-1440.png) / [Light 1920](after/sidebar-light-1920.png) / [Dark 1920](after/sidebar-dark-1920.png)
- Footer：[Light](after/footer-light-1440.png) / [Dark](after/footer-dark-1440.png)
- Mobile drawer：[390 Dark](after/mobile-drawer-dark-390.png)
- 全部 before：`docs/qa/v8/before/`；全部 after：`docs/qa/v8/after/`

## 7. 测试

- `pnpm check`：通过
- `pnpm lint`：通过
- `pnpm test`：27 passed
- `pnpm build`：通过
- `pnpm exec playwright test --config=playwright.design.config.ts tests/design.spec.ts --project=chromium`：8 passed
- `pnpm e2e`：106 passed, 12 skipped（Chromium + WebKit）
- 首轮 E2E 发现旧测试按 `Toggle theme` 可访问名称定位主题按钮；已恢复该可访问名称并复跑，相关 4 个用例通过，最终全量通过。
- 针对性浏览器检查：主题 Light→Dark→Light、Settings 路由、mini card demo-1→demo-2 标题同步、Collections 滚到底后卡片位置不变、1920 下卡片/ footer 不重叠、390 下无横向溢出。

## 8. 约束

未执行 `git add`、commit、push 或 deploy；工作区仅保留上述源码修改与 `docs/qa/v8` 新增文件。
