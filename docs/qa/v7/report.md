# v7 底部基线对齐

本次只处理 Overview / Reader 右侧内容与左侧固定导航栏的底部基线，不改变品牌、配色、卡片材质、顶部布局、PDF 逻辑或按钮体系。

## 改动

`src/styles/v1.css`：

- `.v1-workspace` 底部 padding 由 `38px` 改为 `26px`，与侧栏 `inset: 26px` 一致。
- `.v1-overview` 高度由 `calc(100dvh - 66px)` 改为 `calc(100dvh - 54px)`。
- `.v1-reader` 高度由 `calc(100svh - 66px)` 改为 `calc(100svh - 54px)`。
- 桌面端 `.v1-reader` 移除 `page-content` 自带的 24px 底部 padding，使 PDF / Context 面板本身抵达与侧栏一致的下边缘（顶部 24px padding 保留）。
- 1399px 以下 Overview 的 `min-height` 同步改为 `calc(100dvh - 54px)`；移动端仍使用原有 `auto` 高度和页面自然滚动，不强行拉伸。

## 实测几何

### Overview

| 视口 | 侧栏底边 | 修改前右侧底边 | 修改后右侧底边 |
| --- | ---: | ---: | ---: |
| 1440×900 | 874 | 862 | **874** |
| 1920×1080 | 1054 | 1042 | **1054** |

1440 下 Recently Added、Index、Research Links 的底边均为 874；1920 下均为 1054。

### Reader

| 视口 | 侧栏底边 | 修改前 PDF/Context 底边 | 修改后 PDF/Context 底边 |
| --- | ---: | ---: | ---: |
| 1440×900 | 874 | 850 | **874** |
| 1920×1080 | 1054 | 1030 | **1054** |

侧栏与面板的 12px/24px 差值已变为 0；页面无额外滚动（1440 scrollHeight 900，1920 scrollHeight 1080）。

## 截图

### Overview 底部对比（Light 1440）

| Before（862） | After（874） |
| --- | --- |
| ![before](before-overview-light-1440-bottom.png) | ![after](after-overview-light-1440-bottom.png) |

完整页面：

| Before | After |
| --- | --- |
| ![before full](before-overview-light-1440.png) | ![after full](after-overview-light-1440.png) |

Dark：

| Before | After |
| --- | --- |
| ![before dark](before-overview-dark-1440-bottom.png) | ![after dark](after-overview-dark-1440-bottom.png) |

### Reader 底部对比（Light 1440）

| Before（面板 850） | After（面板 874） |
| --- | --- |
| ![before](before-reader-light-1440-bottom.png) | ![after](after-reader-light-1440-bottom.png) |

完整页面：

| Before | After |
| --- | --- |
| ![before full](before-reader-light-1440.png) | ![after full](after-reader-light-1440.png) |

Dark：

| Before | After |
| --- | --- |
| ![before dark](before-reader-dark-1440-bottom.png) | ![after dark](after-reader-dark-1440-bottom.png) |

1920 的完整图与底部裁图同样在 `docs/qa/v7/`，文件名为 `{before,after}-{overview,reader}-{light,dark}-1920*.png`。

## 检查

- Design 设计测试：8 passed。
- 1920/1440/390 均无横向溢出；1440/1920 页面无额外纵向滚动。
- 390 下侧栏隐藏，Overview/Reader 仍按原移动布局自然滚动；不存在的“侧栏底边”不做强行对齐。
- `pnpm check`、`pnpm lint`、`pnpm test`（27 passed）、`pnpm build` 均通过。
- 完整 `pnpm e2e`：Chromium + WebKit，**106 passed，12 skipped，3.0m，退出码 0**。

未提交、未推送、未部署。
