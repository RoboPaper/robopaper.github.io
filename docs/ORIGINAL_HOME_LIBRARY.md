# 原站 Overview、Library 与分类导航

更新：2026-12-11。适用地址：<https://robopaper.github.io/>。`/new-web/` 的实现、公开研究数据和本地工作区不变。

## 页面与入口

| 入口 | 行为 |
| --- | --- |
| `#/`、`#/overview` | 新 Overview：首页欢迎、继续阅读、真实阅读概览、最多六个分类、最近论文、Inbox 整理入口和常用链接 |
| `#/library` | 原 Overview 的完整 Table / Folders 管理界面，包括搜索、列设置、分页、评分、状态、标签和批量操作 |
| `#/reader/<id>` | 原有阅读器、阅读标签页、双栏、进度和文档信息功能 |
| `#/settings` | 原有私有 GitHub 库连接和设置 |

Overview 和 Library 的 **Add paper**、Library 的 **Import**、Settings 的 **Import arXiv** 都默认打开 arXiv。上传原始文件时切换 **Upload PDF**；单篇和多篇 arXiv 导入仍沿用现有元数据确认、逐篇分类及失败重试流程。未连接私有库时仍先进入连接设置。

首页所有论文、分类和计数来自原有已连接私有库，不显示虚构演示论文。分类按自然名称顺序显示前六个，更多分类始终可从左侧树或 Library 访问。继续阅读保存页码；阅读节律依据每篇论文的最近一次访问日期，不虚构完整访问日志、阅读时长或缺少总页数时的百分比。

## 文件夹与四个智能视图

- Collections 每一级按名称自然排序：数字在字母之前，`2` 在 `10` 之前，字母忽略大小写。只调整显示顺序，不改写现有分类的 `order` 或成员关系。编辑表单不再提供会与名称排序冲突的手动排序位置。
- 文件夹内直接显示其论文，子文件夹继续嵌套；折叠状态沿用 `rp:tree`。箭头用于展开/折叠，文件夹名称打开 Library 中的分类结果，论文直接打开 Reader。原有右键、重命名、新建子分类和拖入归类保留。
- 删除独立的底部 Papers 列表，避免分类树下方再重复一份文献。
- **All papers** 显示全部文献；**Inbox** 仅显示未分配任何分类的文献；**Recently added** 沿用最近 25 篇；**Recently read** 按实际最近阅读时间排序。这些是同一份论文数据的视图，不是额外文件夹。
- 未分类论文只需在 Inbox 里用行菜单、批量编辑或拖入文件夹归类。保存后即时从 Inbox 消失、出现在对应文件夹，原 PDF 路径同步规则继续由现有服务处理。
- 左侧 Tags 筛选保留；应用标签时，Library 结果和分类树里的论文/计数同步筛选。清除或切换范围沿用原有行为。

## 常用链接与背景

常用链接替代参考设计中的 Rising Scholars 区域：

- [ChatGPT](https://chatgpt.com/)
- [GitHub](https://github.com/)
- [北航邮箱](https://mail.buaa.edu.cn/)（入口核对：[北航网络信息中心指南](https://nic.buaa.edu.cn/info/1023/4544.htm)）
- [AIHOT](https://aihot.news/)（域名核对：[官方更新日志](https://aihot.news/changelog)）

链接在新标签打开，保留文字标签，不加载外部图标或追踪脚本。

浅色、深色背景均改为项目所有者提供的 `public/backgrounds/background.jpg`。文件本身不修改；CSS 中心取景避开原始图像上下黑边，两套主题使用各自遮罩保证文本可读。切换主题不会重复下载另一张照片。增强对比度/减少透明度偏好仍使用既有回退。

## 工程边界

论文 Schema、私有 GitHub 连接、导入服务、数据结构和后端仓库不变。`Library.tsx` 承接原管理页面，表格偏好沿用现有键名，避免重置用户列设置、文件夹视图和宽度。新增 `libraryPresentation.ts` 集中负责自然名称排序和最近阅读排序；新首页样式在 `home.css` 中复用原站语义颜色、间距、圆角及按钮/卡片。

## 验证与截图

- `pnpm check`、`pnpm lint`、`pnpm test`、`pnpm build` 均通过；单测 27 项。
- 新增首页/侧栏检查在 Chromium、WebKit、Firefox 上共 12 项通过。额外三项是仅用于手动留存旧版截图的 baseline 条件跳过。
- 原有 UI 检查在 Chromium / WebKit 覆盖 98 项通过，10 项按既有浏览器/视觉审计条件跳过。验证由完整运行和受新路由、默认模式、背景影响的针对性复测组成。
- 原有回归包含表格筛选、分类管理、拖拽宽度、阅读标签页、双栏、PDF 主题/翻页/位置恢复、多行 arXiv 导入等。
- 独立 New Web 的 Chromium 六项检查通过，源码及已有截图不纳入本次修改。
- Inbox 验证实际使用隔离的可写 GitHub 模拟：未分类 → 批量选择分类 → Inbox 清空 → 文件夹出现论文。没有操作真实个人文献。

实际命令：

```sh
pnpm check
pnpm lint
pnpm test
pnpm build
pnpm e2e
ROBOPAPER_FIREFOX=1 pnpm exec playwright test --config playwright.home.config.ts
pnpm exec playwright test --grep 'expands nested categories|uses the native shell|aligns both workspace panels|loads a single local wallpaper'
pnpm exec playwright test --config playwright.new-web.config.ts --project chromium
```

本机沿用临时 Node 24.16.0 / pnpm 启动器以绕开 Codex 内置 Node 的 macOS 原生模块限制；没有将本机路径写入产品脚本。独立预览服务器不能同时占用同一项目锁，相关浏览器检查按顺序执行。

截图位于 [original-home-2026-12-11](qa/original-home-2026-12-11/)：

- [修改前](qa/original-home-2026-12-11/before.png)
- [深色首页](qa/original-home-2026-12-11/chromium-overview-dark.png)
- [浅色首页](qa/original-home-2026-12-11/chromium-overview-light.png)
- [常用链接与 Inbox](qa/original-home-2026-12-11/chromium-quick-links.png)
- [文件夹内打开论文](qa/original-home-2026-12-11/chromium-nested-reader.png)
- [Library 与标签筛选](qa/original-home-2026-12-11/chromium-library-tags.png)
- 同目录包含 1920、1280、768、390 px 及其他两种浏览器的实际截图。所有截图仅含测试夹具，不含真实个人文献。
