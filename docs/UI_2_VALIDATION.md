# UI 2.0 验证记录

## 测试边界

测试使用公开格式的合成论文和隔离 GitHub API 模拟服务。元数据编辑走真实 Workspace → GitHub 事务代码，再由内存服务应用提交。不使用真实 token，不访问私人论文库，不向数据仓库写入。

生产构建通过本地 Vite Preview 提供，浏览器为 Chrome 158、Playwright WebKit 27.2 和 Firefox 159。WebKit 结果属于引擎回归，不等同 Safari.app 或真机测试；Edge 沿用 Chromium 实现，没有单独实测。

## 功能验证

覆盖项目完整回归及 UI 2.0 新增检查。

| 范围 | 验证内容 |
| --- | --- |
| 论文库 | 搜索、拼写容错、组合筛选、排序、表格列宽与隐藏、文件夹层级、标签、列表选中与打开。 |
| PDF 基础 | PDFium/WASM 加载，翻页、数字页码、缩放、Fit Width / Page、旋转、目录、缩略图、搜索、链接、Chrome 文本选取复制、下载、Original/Night/Sepia/Auto。 |
| 多文档 | 页签打开、复用、关闭、中键关闭、路由、返回、刷新、LRU 淘汰、缓存复用、快速切换及精确阅读相机恢复。 |
| 双栏 | 独立页签与文档、独立翻页和缩放、激活区切换、拖拽页签、关闭空分栏、刷新及单双栏恢复。新增 16px 分栏热区，支持箭头调整并持久化比例。 |
| 阅读模式 | Spatial / Immersive × Single / Split × Info hidden / open 八种组合。模式与 Info 切换检查 Viewer session 和打开次数保持不变，页码保持不变，Info 不压缩阅读区。 |
| 智能显隐 | 2500ms 闲置渐隐，鼠标和 Tab 唤醒，工具栏焦点、Info、搜索输入和原生浮层展开时不隐藏，Esc 逐层关闭并退出沉浸。 |
| Inspector | Importance、Status、Collections 多选、标签新增/移除更新正确激活文档；另一篇论文不被修改；Overview 立即反映更新。嵌套多选和 Select 不误关 Info。 |
| Details / Notes | 全部详情入口可用，关闭详情后重新打开恢复未保存 Notes 草稿，保留原有保存与冲突检查。 |
| 全局 | 明暗和系统主题、未连接空状态、GitHub 连接恢复、侧栏拖拽/键盘/双击复位、品牌图标、面板上下对齐。 |

最终执行结果在发布验收完成后记录于本文件末尾。

## 视觉验证

[Before](screenshots/spatial-ui/before/) 与 [After](screenshots/spatial-ui/after/) 均为真实浏览器截图。重点证据如下。

| 场景 | 证据 |
| --- | --- |
| 原默认 Reader | [Before light](screenshots/spatial-ui/before/reader-light.png) · [Before dark](screenshots/spatial-ui/before/reader-dark.png) |
| 默认单栏与浮动 Info | [单栏](screenshots/spatial-ui/after/spatial-single-hidden.png) · [Info](screenshots/spatial-ui/after/spatial-single-inspector.png) |
| 默认双栏 | [隐藏 Info](screenshots/spatial-ui/after/spatial-split-hidden.png) · [展开 Info](screenshots/spatial-ui/after/spatial-split-inspector.png) |
| 沉浸单栏 | [隐藏 Info](screenshots/spatial-ui/after/immersive-single-hidden.png) · [展开 Info](screenshots/spatial-ui/after/immersive-single-inspector.png) |
| 沉浸双栏 | [隐藏 Info](screenshots/spatial-ui/after/immersive-split-hidden.png) · [展开 Info](screenshots/spatial-ui/after/immersive-split-inspector.png) |
| 整页空间与暗色 | [浅色 Fit Page](screenshots/spatial-ui/after/audit/spatial-fit-page-light.png) · [暗色](screenshots/spatial-ui/after/audit/spatial-fit-page-dark.png) · [暗色 Info](screenshots/spatial-ui/after/audit/inspector-dark.png) |
| 沉浸纸张 | [浅色](screenshots/spatial-ui/after/audit/immersive-fit-page-light.png) · [暗色](screenshots/spatial-ui/after/audit/immersive-fit-page-dark.png) |
| 响应式与可访问性 | [1920px](screenshots/spatial-ui/after/audit/reader-1920.png) · [1024px](screenshots/spatial-ui/after/audit/reader-1024.png) · [390px](screenshots/spatial-ui/after/audit/reader-390.png) · [200% 字号](screenshots/spatial-ui/after/audit/text-200-percent.png) · [高对比](screenshots/spatial-ui/after/audit/increased-contrast.png) |

六种本地背景在两种主题中均渲染比较，文件为 `after/audit/background-{light,dark}-{name}.png`。默认继续选择 cool-light-2 / cool-dark-2。纸张周围的背景与阴影可见，Reader 外层 18%，PDF shell 与 canvas 透明；引擎纸张本体不透明，正文没有 blur / displacement。

截图后修正了重复缩放按钮、Info 标题溢出、Details 与添加标签按钮被撑出容器、宽屏原生面板自动停靠，以及捕获动画中间帧的问题。

## 光学验证

增强范围限定为 Info / 沉浸按钮组。长页签容器、原生 PDF 栏与 Inspector 使用共享 CSS 玻璃。Chrome 的滤镜声明、真实条纹背景下增强/关闭增强截图及像素比较均保存到 [performance](screenshots/spatial-ui/performance/)。诊断条纹用于单独观察光学层，不是产品背景。

位移非常轻微，效果依赖底层图像的明暗变化。没有将 CSS 渐变声称为真实折射，也没有将 CSS.supports 的通过视为像素渲染证明。WebKit / Firefox 使用无 SVG URL 的 CSS 降级。

Firefox 的 Playwright 动态 contrast 覆盖会更新 matchMedia，却保留已解析样式表的旧计算。高对比在偏好设置后重新加载验证；另以原生 `browser.display.document_color_use=2` 启动 Firefox，验证 forced-colors 下背景关闭、玻璃无实际模糊。该限制已记录，不跳过整个 Firefox 功能回归。

## 性能方法与局限

两份合成 PDF 各 120 页、各包含 8MiB 附件，用相同布局持续滚动并采样 149 个 rAF 间隔。比较旧版 `737dc69` 独立本地构建与当前构建。记录首个栅格时间、rAF median/p95、已加载页面栅格数，以及 Chromium JS 堆与 DOM 指标。

附件用于模拟文件读取、验证和引擎载入压力；页面为文字和矢量图表。这不能代替扫描图片密集型论文、低端移动设备或长期数小时使用的压力测试。首帧时间包含引擎启动与缓存差异，单次结果不能当作稳定加载提速。

并发运行多种浏览器时，旧版、增强版和关闭 SVG 的当前版均曾采到 33.3ms 的 Chromium rAF 节奏。不能把该差异归因于本次视觉修改。最终对照顺序运行，避免用不同并发条件给出性能结论。

JS 堆不包含全部 PDFium/WASM 和 GPU 显存。GPU 显存没有可靠跨浏览器接口，本轮未直接量化。虚拟化、缓存上限和卸载监听器通过现有实现与回归验证。

## 复现命令

```sh
pnpm check
pnpm lint
pnpm test
pnpm build
pnpm preview --port 4198 --strictPort
ROBOPAPER_BASE_URL=http://127.0.0.1:4198 ROBOPAPER_CHROME=1 ROBOPAPER_FIREFOX=1 pnpm e2e
ROBOPAPER_BASE_URL=http://127.0.0.1:4198 ROBOPAPER_CHROME=1 ROBOPAPER_SCREENSHOTS=docs/screenshots/spatial-ui/after pnpm e2e --project chromium --grep 'spatial reader preserves|captures spatial'
ROBOPAPER_BASE_URL=http://127.0.0.1:4198 ROBOPAPER_CHROME=1 ROBOPAPER_FIREFOX=1 ROBOPAPER_SPATIAL_BENCH=1 ROBOPAPER_SCREENSHOTS=docs/screenshots/spatial-ui/performance pnpm e2e --workers 1
```

Firefox 需先执行 `pnpm exec playwright install firefox`，`ROBOPAPER_FIREFOX=1` 才会加入 Firefox 项目。默认本地/CI 使用已有 Chrome 与 WebKit 范围。

## 最终验证结果

TypeScript、ESLint、11 项 Vitest 检查与生产构建通过。最终生产构建的 Chrome、WebKit、Firefox 全量回归为 **119 项通过、10 项按条件跳过**。截图仅由 Chrome 采集，剪贴板与浏览器全屏检查仅在 Chrome 运行，原生 forced-colors 检查仅在 Firefox 运行。

侧栏双击复位已修正 Chromium 对 pointerdown.preventDefault 的兼容鼠标事件抑制，三个浏览器各重复三次共 9 项通过。收起 Info 后不保留浮层定位节点，打开后的默认焦点也已实际检查。原有拖拽、键盘和持久化均保留。

### 顺序性能对照

每次只运行一个浏览器任务，`workers:1`。数值为 median / p95 rAF 间隔。

| 引擎 | 改前 | 改后 | 首栅格单次值 | 改后左右栅格数 |
| --- | --- | --- | --- | --- |
| chromium | 16.7 / 16.8ms | 16.7 / 16.7ms | 1477 → 1457ms | [4, 6] |
| webkit | 17.0 / 18.0ms | 17.0 / 19.0ms | 1650 → 1483ms | [16, 18] |
| firefox | 8.3 / 25.0ms | 8.3 / 50.0ms | 1367 → 1297ms | [4, 6] |

Chromium 滚动结束的 JS 堆本次为 30.4 → 41.1MiB。GC 时机、额外控件、当前可见页与缓存均影响该值；没有从单次样本推断泄漏或长期内存保证。左右栅格数远小于 120 页，虚拟化保持有效。

隔离条纹诊断中，增强与 CSS 降级有 286 个像素发生变化，最大通道差 2/255；效果保持低强度。像素结果只证明该测试条件下存在位移画面差异，不代表原生 Apple 材质或复杂光学模拟。

### Firefox 补充测量

栅格元素出现不代表相机恢复已完成。进一步将滚动采样起点移到两个 `.pdf-loading` 均消失之后，各重复三次。旧版 p95 约 25ms，最终版本约 41.7–50ms；中位数约 8.3ms，最终版本大于 32ms 的帧为 19–36/149。这里测量稳定阅读阶段，没有把图像首次出现等同于 PDF 已完成视图恢复。

另外尝试关闭浮动控件 blur、缩短纸张阴影、增加固定环境缓存背景，以及将原生主工具栏移回贴边布局，均未消除尾部长帧。因此未把无效的材质弱化和布局变化合入产品。实验数据保存在 `performance/experiments/`。Firefox 的高频滚动尾延迟仍是本轮已知性能限制，不能宣称三引擎所有性能指标均等同旧版。Chrome、WebKit 保持前述结果。

### 浏览器全屏

全屏目标使用应用根元素。若只全屏 Reader 子树，Radix 默认向 body 挂载的 Info 和 Select 会位于全屏树外，因此改为应用级目标。沉浸模式仍单独控制导航与 Header，退出浏览器全屏不退出沉浸。新增实浏览器检查覆盖 Info 与状态菜单、模式独立性和 Viewer session 保留。
