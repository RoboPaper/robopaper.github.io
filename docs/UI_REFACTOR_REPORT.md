# RoboPaper 原生 UI 整改

以 Shadcn Admin 指定源码提交 `0b401cae16ef309cf79a1fe1638f46c4778f06fa` 为基线，运行其生产构建并与 RoboPaper `029a483` 及整改版比较。包版本为 2.2.1，官方同名标签指向 `0217f8c`。 [源码审查与迁移映射](UI_ARCHITECTURE_AUDIT.md)

| 页面 | 原版 Shadcn Admin | RoboPaper 整改前 | RoboPaper 整改后 |
| --- | --- | --- | --- |
| 总览亮色 | [Tasks](screenshots/ui-refactor/upstream/tasks-light.png) | [总览](screenshots/ui-refactor/before/overview-light.png) | [Papers](screenshots/ui-refactor/after/overview-light.png) |
| 总览暗色 | [Tasks](screenshots/ui-refactor/upstream/tasks-dark.png) | [总览](screenshots/ui-refactor/before/overview-dark.png) | [Papers](screenshots/ui-refactor/after/overview-dark.png) |
| 设置 | [亮色](screenshots/ui-refactor/upstream/settings-light.png) · [暗色](screenshots/ui-refactor/upstream/settings-dark.png) | [设置](screenshots/ui-refactor/before/settings.png) | [亮色](screenshots/ui-refactor/after/settings-light.png) · [暗色](screenshots/ui-refactor/after/settings-dark.png) |
| 阅读 | — | [亮色](screenshots/ui-refactor/before/reader-light.png) · [暗色](screenshots/ui-refactor/before/reader-dark.png) | [亮色](screenshots/ui-refactor/after/reader-light.png) · [暗色](screenshots/ui-refactor/after/reader-dark.png) · [正文夜间](screenshots/ui-refactor/after/pdf-night.png) |
| 弹窗 | [Import Tasks](screenshots/ui-refactor/upstream/dialog.png) | [Add Paper](screenshots/ui-refactor/before/add-paper.png) | [上传](screenshots/ui-refactor/after/add-paper-upload.png) · [arXiv](screenshots/ui-refactor/after/add-paper-arxiv.png) |

[文件夹](screenshots/ui-refactor/after/folder-view.png) · [折叠侧栏](screenshots/ui-refactor/after/sidebar-collapsed.png) · [筛选](screenshots/ui-refactor/after/filter-popover.png) · [搜索](screenshots/ui-refactor/after/command-palette.png)

主要截图使用 Chrome 158、1440 × 900、DPR 1。目录中另有宽屏、窄桌面和移动端。新增论文截图使用示例数据或合成 API 响应。

原版与整改版采用白色和深蓝灰 OKLCH 背景、原版 64px Header、16rem 桌面侧栏、24px Tasks 标题和同源 Inter。原版的 32px Faceted Filter、表头排序、View dropdown、分页和 Radix 弹窗已迁入。新增的统计卡、分组与元数据是论文库功能。Reader 使用同一套 Sidebar 与控件，其桌面左栏放在可拖动面板内，窄窗口通过原生 Sidebar Sheet 展开。

删除 `src/styles.css` 和 `src/shadcn.css` 的旧主题、表格、表单、导航及弹窗规则。业务 CSS 留在 `src/styles/reader.css`，用于 PDF 尺寸、分栏和正文滤镜。Demo 提供 Add Paper、真实的本地 PDF 预览和只读示例库。保存和 arXiv 工作流需要 GitHub 连接。
## PDF 首屏性能

使用 Chrome 158.0.8127.37、1440 × 900、DPR 1，在同一隔离分支读取相同的 RT-2 PDF（15,668,163 字节）。每次冷启动都创建新的浏览器上下文，连接 GitHub 并进入 Overview，再从论文标题点击计时。每次热启动都在同一页签离开 Reader 后立即重开同一篇论文。探针在首张正文图片已解码且具有有效布局尺寸的动画帧停止计时。它只允许 GitHub 读请求。

| 观测阶段 | 整改前 Pages（3 次中位数） |
| --- | ---: |
| 冷启动点击到首张正文图像 | 15,047 ms（14,065–18,013 ms） |
| 热启动点击到首张正文图像 | 2,214 ms（2,197–2,231 ms） |
| GitHub 请求开始到文件流读完 | 7,052 ms |
| SHA-256 WebCrypto | 9.4 ms |
| Worker 脚本请求 | 1,296 ms |
| WASM 请求 | 1,900 ms（1,401–3,079 ms） |
| Worker 创建到 PDFium ready（含脚本和 WASM） | 3,668 ms |
| WASM 响应结束到 PDFium ready | 30.8 ms |
| PDFium ready 到首张正文图像 | 2,699 ms |
| 每次冷启动 / 热启动读取私有 PDF | 1 / 0 |
| 退出 Reader 后活动 Worker | 0 |

浏览器分别记录 GitHub 文件流读取、WebCrypto SHA-256、Worker 的 `ready` 消息和 WASM 请求。Worker ready 到首张图像包含打开文档和光栅绘制。Worker 启动跨度包含两个资源请求，不能与这些请求时长相加。流式 WASM 编译可以与下载重叠。旧版 PDF.js 的一次 5.9 秒结果来自另一部署，适合保留为历史观察。此轮的时序表明，串行的 GitHub PDF、Worker 脚本及 WASM 下载是冷启动的主要成本；WASM 响应结束后到引擎可用约 31 ms。热启动复用已校验 PDF 字节，每次退出后回收 Worker。

复现命令假设本机已安装 Chrome，并拥有隔离测试分支的现有授权。可加 `ROBOPAPER_PERF_COMPARE_URL` 指向第二个本地构建，在同一 Chrome 进程中交替测试顺序。对比不写入 GitHub 数据。

```sh
ROBOPAPER_BASE_URL=https://robopaper.github.io \
ROBOPAPER_TEST_BRANCH=integration/runtime-20261130 \
node scripts/measure-reader.mjs
```

### 整改前后同条件对照

同一 Chrome 进程和同一 15,668,163 字节 RT-2 文件，每个构建各测三次冷启动及三次页签内热启动。整改前构建 `029a483` 与整改后构建分别从同一静态 HTTP 服务配置的两个回环端口加载，顺序为前后、后前、前后。静态资源使用回环网络，PDF 始终经真实 GitHub API 读取。下表以毫秒记录中位数，括号给出三次观测范围。

| 阶段 | 整改前 | 整改后 |
| --- | ---: | ---: |
| 冷启动点击到首张正文图像 | 10,247.3（8,796.6–10,696.4） | 10,330.1（9,445.3–11,096.6） |
| 热启动点击到首张正文图像 | 2,247.6（2,247.3–2,564.4） | 2,263.8（2,247.2–2,347.5） |
| 点击到发出 GitHub PDF 请求 | 342.4 | 350.5 |
| GitHub PDF 请求到文件流读完 | 7,463.5（6,071.8–7,995.8） | 7,548.0（6,769.2–8,414.0） |
| GitHub PDF 请求到响应头 | 1,309.4 | 1,227.2 |
| SHA-256 WebCrypto | 9.4 | 9.5 |
| PDF 校验结束到创建 Worker | 41.3 | 44.5 |
| Worker 脚本请求 | 20.1 | 23.0 |
| WASM 请求 | 14.6 | 13.9 |
| Worker 创建到 PDFium ready | 94.2 | 95.3 |
| WASM 响应结束到 PDFium ready | 30.3 | 29.4 |
| PDFium ready 到首张正文图像 | 2,231.1 | 2,181.7 |
| 冷启动 / 热启动 GitHub PDF 请求数 | 1 / 0 | 1 / 0 |
| 退出 Reader 后活动 Worker | 0 | 0 |

按每次样本扣除 GitHub 文件流读取阶段后，前后冷启动的时长中位数分别为 2,724.8 ms 和 2,682.6 ms。该对照样本中，页签内热启动和 PDFium ready 到首张正文图像的耗时接近。回环服务器用于比较应用改造差异，公网资源下载的时长见上表。

## 浏览器与 CI

在 1440px 宽度对比浏览器计算值，原版与整改版的侧栏外宽均为 256px，折叠宽度为 66px，Header 为 64px，Main 上下和左右内距分别为 24px 和 16px。表头均为 40px，正文 14px，控件维持原版的圆角和焦点样式。论文行高随标题、作者和标签换行而变化。1024px 和移动窗口下，宽表在表格框内横向滚动，页面整体没有水平溢出。

Chrome 和 WebKit 公开回归通过 10 项，WebKit 跳过重复截图与剪贴板检查。重构分支 GitHub Actions 已通过严格类型检查、Lint、七项 Vitest 检查和静态构建。 [分支 CI](https://github.com/RoboPaper/robopaper.github.io/actions/runs/46452760694)

真实 GitHub 回归覆盖六项场景。隔离分支验证了私有 PDF、arXiv 导入并打开、错误凭证、重复及超限 PDF、权限拒绝及重新连接。独立重跑完成了 150 页 PDF 的原子提交、键盘跳到第 145 页、两个会话并发更新、笔记、分类迁移、替换及删除。原始数据与凭证未写入公开产物。

## 正式站点

整改构建 `79366e9` 已部署。After 目录的 19 张截图从正式域名重新采集，生产页面确认使用 `index-OPn009fw.js`。 [Pages 部署](https://github.com/RoboPaper/robopaper.github.io/actions/runs/46453843014)
