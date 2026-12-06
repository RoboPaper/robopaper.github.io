# Reader 工具栏与主题修正

本轮按实际阅读反馈修正以下行为。

- Thumbnails 和 Outline 使用官方 dock 面板。点击缩略图或目录条目后继续常驻，可通过工具按钮或面板关闭按钮收起，宽度可拖拽调整。
- 移除 Reader 独立的应用页眉，将主题、搜索、侧栏开关合并到文档工作区；单栏顶部一行，双栏保留共享操作及各自页签。PDF 工具移到底部，不再在正文顶部叠加一行。
- 阅读实例窄于 760px 时只创建一个底部浮动栏，翻页、页码、缩放和适应宽度优先，其余工具折叠进 More。使用 EmbedPDF LayoutEnv 的宽度响应，不通过改变 React Viewer 配置重建文档。
- 用户更换网页主题时，PDF 配色切回 Auto 并同步明暗，避免旧 Original 偏好让网页变暗而纸张仍白。用户仍可手动选 Original、Night、Sepia；下一次主动更换网页主题时重新跟随。
- PDF 舞台顶部留白从 76px 缩至 24px。底部保留安全滚动区域，使首尾页正文可以滚动到浮层之外。手机隐藏无作用的禁用单双栏开关。

## 实际截图

[单栏亮色](screenshots/reader-compact/compact-reader-light.png) · [目录与 Info](screenshots/reader-compact/compact-reader-outline-info.png) · [目录常驻与暗色 PDF](screenshots/reader-compact/compact-reader-dark.png) · [双栏底部单行](screenshots/reader-compact/compact-reader-split-dark.png) · [手机窗口](screenshots/reader-compact/compact-reader-mobile.png)

## 检查范围

使用合成论文和隔离 GitHub API 夹具，检查选择目录条目与双击缩略图后面板仍在、手动 Original 偏好下网页明暗切换会恢复 PDF 跟随、Viewer session 不变、双栏各自只有一条底部工具栏、折叠菜单仍可唤出目录，以及窄屏没有横向页面溢出。类型检查、Lint、单元测试与生产构建同时执行。

最终结果为 Chrome、WebKit、Firefox 全量回归 123 项通过、12 项按浏览器能力或截图条件跳过。类型检查、Lint、11 项单元测试与生产构建通过；新增明暗跟随和双栏折叠菜单专项检查在三个浏览器均通过。截图覆盖单栏、目录与 Info、暗色纸张、双栏底部单行和 390px 窗口。

GitHub Pages 线上追加复查通过：PDF 阅读与常驻面板、网页主题与纸张同步、双栏单行及折叠菜单。线上双栏验收先等待两个文档的页面真正渲染，再检查工具栏，避免把引擎首次下载过程当作界面失败。

底层论文结构、阅读页码/缩放恢复、原生 PDF 搜索与文档缓存逻辑不变。此前 Firefox 压力测试的尾延迟限制仍见 UI_2_VALIDATION.md，本轮未宣称已消除该限制。
