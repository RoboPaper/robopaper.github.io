# UI 2.0 技术与产品调研

本轮实际访问用户指定的全部站点，并核对 EmbedPDF 已安装的 3.4.0 类型定义和实现。开源仓库代码及 LICENSE 下载至临时调研目录进行阅读，没有直接引入其运行时依赖。以下记录以本次访问时的内容为准。

## 产品与设计资料

| 资料 | 核查与采用 |
| --- | --- |
| [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) | 文档入口需要 JS，进一步读取官方 Markdown 入口及已安装 apple-design 资料。采用内容层级、临时信息、文字对比度和功能层玻璃原则。Apple 文档不是可复制 UI 代码库。 |
| [Meet Liquid Glass · WWDC25 219](https://developer.apple.com/videos/play/wwdc2025/219/) | 实际打开视频页与文字内容。采用透射、边缘光、空间层次的材质思路，Web 实现不声称等同 Apple 原生光学系统。 |
| [MarginNote](https://www.marginnote.com/) | Web 阅读工具访问失败后，用直接 HTTPS 成功取得主页，HTTP 200、34,733 bytes。当前 MN5 页面强调按阅读任务组织工具、场景模板和保留完整功能。采用按需显露的工作空间组织，不复制商业代码或图像。 |
| [PDF Expert](https://pdfexpert.com/) | 实际访问阅读、编辑及批注产品页，参考以文档为主的工具组织。商业产品，不作为代码依赖。 |
| [Highlights](https://highlightsapp.net/) | 实际访问科研 PDF 阅读产品页，参考文档与研究信息的轻量关系。商业产品，不作为代码依赖。 |
| [Zenith PDF](https://github.com/andrealo20/Zenith-PDF) | 核查仓库和 GPL-3.0 LICENSE，提交 `7c1c3d9cb76e0546257011c2830bd15781c9cc1e`。当前为 Python / Qt6 / PDFium 桌面应用，不是可直接接入 React 的 Web 液态玻璃工具栏。仅作产品参考，未复制 GPL 代码。 |

## EmbedPDF

实际安装 `@embedpdf/viewer-react`、engine 与 WASM 均为 **3.4.0**。已阅读安装包的 `ViewerConfig`、`Layout`、`ThemeTokens`、`StageConfig` 和浮动工具栏实现，使用类型检查验证调用，未升级引擎。

| 官方资料 | 经版本核查的接口及用途 |
| --- | --- |
| [Reader example](https://www.embedpdf.com/docs/viewer/react/examples/reader) | `page-shadow`、`canvas`、浮动阅读控制。示例中的暖色及双页默认不直接套用。 |
| [Layout](https://www.embedpdf.com/docs/viewer/react/customize/layout) | `place('main',{float:'top'})`、`place('pager',{float:'bottom'})`、`add`、`remove`、`panels({present,width})`。原生响应式控件和菜单保持可用。 |
| [Theming](https://www.embedpdf.com/docs/viewer/react/customize/theming) | `background` / `canvas` 透明；`surface` / `surface-raised` 使用应用玻璃变量；`page-shadow` 使用纸张阴影。原生 `::part(toolbar)` 可以外部统一材质。 |
| [Headless React](https://www.embedpdf.com/docs/headless/react) | 可完全自建界面，但会扩大状态、交互与虚拟化迁移范围。本轮 Viewer 公开接口已经足够，因此保留 Viewer。 |

安装包 `kernel/config.d.ts` 明确列出 live config keys。`layout` / `plugins` 不属于 live keys，更换它们会重新挂载 Viewer。因此模式变化由外部布局和 CSS 控制，这两个配置保持稳定引用。Stage 的 `padding` 与 `gap:{px:24}` 保留安全留白，双页、旋转和现有相机 API 不变。

Shadow DOM 内只保留已有的页签隐藏和页面栅格配色适配。新增舞台、阴影与工具栏定制通过公开接口完成。

## 玻璃实现与许可证

| 项目 | 实际版本 / 许可 | 代码核查与判断 |
| --- | --- | --- |
| [nordify/css-liquid-glass](https://github.com/nordify/css-liquid-glass) | `00cfe6f9b15b72211853f190206bec6493907454` · MIT | 阅读 `HOW-IT-WORKS.md`、maps.ts、liquid-glass.ts/css。真实 live backdrop 位移，九切片边缘场、反射和多层光效。多层滤镜及完整反射并不适合本项目全部面板，采用静态边缘场的技术原理，未复制完整实现。 |
| [kucukkanat/liquid-glass](https://github.com/kucukkanat/liquid-glass) | `2ef3c5d3005a181f089b38d8b3188fc9163eecc2` · MIT | 阅读 Glass.tsx、displacement、filter、styles、size hook。按控件尺寸生成位移图，RGB 三次位移再混合产生色散。本项目使用一次无色散位移，缩小重绘成本。 |
| [waldbach/liquid-glass-css](https://github.com/waldbach/liquid-glass-css) | `0ebe287ad1a046d73202f418e30f6fa2d5aca2d9` · MIT | 阅读 styles.css 和许可证。多重同心环的 blur/saturation 是近似折射，没有真实几何位移。大量环与饱和度不适合科研工具栏，未采用该实现。 |
| [liquidglass.dev](https://liquidglass.dev/) / [gentpan/liquidglass](https://github.com/gentpan/liquidglass) | `d5db099ef00828496aa2733e4f35542c05a0b1f8` · MIT | 官方原理和源码入口说明，对齐复制的图片可用普通 SVG filter 跨引擎折射，任意实时 DOM 的 backdrop 折射仍有引擎限制。复制背景图片不能真实折射滚动的 PDF 内容，本轮不用它代替实时内容。 |

最终实现 `LiquidGlassSurface` 是应用内的小型 React 组件。仅对 Info / 沉浸按钮组的小面积光学层使用单次 SVG 位移，长页签栏使用 CSS 玻璃；原生 PDF 工具栏和 Inspector 使用共享 CSS Glass。前景不加 `filter`，无 WebGL、无持续光学动画、无第三方在线脚本。许可核查不等于将这些仓库整体引入应用。

## 兼容性决策

- Chrome 实测 SVG backdrop 位移。用同一条纹诊断背景，对增强版与 CSS 降级截图逐像素比较，确认不是只有 CSS 声明而没有画面差异。位移保持克制，不模拟复杂色散。
- Playwright WebKit 与 Firefox 实测 CSS Glass 路径。其折射效果不声称等同 Chromium；功能、文字和层级保持一致。
- 高对比或减少透明度使用实色、关闭复杂材质；减少动态效果关闭过渡。
- 没有独立 Edge、实际 Safari.app 或 iOS 设备测试结果。WebKit 是 Safari 引擎层回归，不能等同全部设备兼容性认证。
- GPU 显存没有跨浏览器可靠接口。本轮测量 rAF 帧间隔、Chromium JS 堆、DOM 和虚拟化栅格数量，不把这些指标写成 GPU 显存数据。

性能实验曾观察到 Chromium 33.3ms 的 rAF 间隔。用旧版和关闭 SVG 的当前版在同样并发条件下复测，也得到 33.3ms，不能据此把降帧归因于 SVG。最终对照顺序运行，保留原始指标和采样限制。
