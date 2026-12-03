# 研读版本记录

## 1.0.0（2026-12-04）

首个统一编号的正式版本。网页模型可在论文和课程问答中生成 Three.js 图解，可打开大图并下载离线 HTML。同济平台支持手填模型、读取可用模型、测试文字回复和刷新恢复。

## 首次编号前的修改

按 Git 拓扑顺序列出进入主线的全部 54 条提交。仓库此前没有发布标签。插件的独立版本和前端资源的缓存参数均未计入产品版本。

| 日期 | 提交 | 修改 |
| --- | --- | --- |
| 2026-11-20 | [00e0e54](https://github.com/Speraymer/yandu/commit/00e0e54) | 发布本地优先的双语 PDF 论文阅读器。 |
| 2026-11-20 | [f08ce02](https://github.com/Speraymer/yandu/commit/f08ce02) | 允许用户在受信任的浏览器记住个人模型密钥。 |
| 2026-11-20 | [04e9fae](https://github.com/Speraymer/yandu/commit/04e9fae) | 导入已有的本地书架。 |
| 2026-11-20 | [61e486d](https://github.com/Speraymer/yandu/commit/61e486d) | 支持引用 AI 回答，新增日间和夜间主题。 |
| 2026-11-20 | [b2d1c0e](https://github.com/Speraymer/yandu/commit/b2d1c0e) | 修复滚动问答区的数学公式辅助层溢出。 |
| 2026-11-20 | [0883078](https://github.com/Speraymer/yandu/commit/0883078) | 发送后清空待引用内容，并在问答历史保留引文。 |
| 2026-11-20 | [0ec828f](https://github.com/Speraymer/yandu/commit/0ec828f) | 支持导出和导入单篇论文及阅读进度。 |
| 2026-11-20 | [f0f8d17](https://github.com/Speraymer/yandu/commit/f0f8d17) | 固定阅读视口，改善问答排版。 |
| 2026-11-20 | [881050e](https://github.com/Speraymer/yandu/commit/881050e) | 支持按问题浏览会话历史，角色标签随消息滚动。 |
| 2026-11-20 | [6d9d9f3](https://github.com/Speraymer/yandu/commit/6d9d9f3) | 支持拖动论文与问答栏的分界线。 |
| 2026-11-23 | [5d1ac43](https://github.com/Speraymer/yandu/commit/5d1ac43) | 新增课程项目，可结合当前课件页提问。 |
| 2026-11-23 | [bee23c9](https://github.com/Speraymer/yandu/commit/bee23c9) | 支持拖入论文和课件文件。 |
| 2026-11-23 | [e33c9c6](https://github.com/Speraymer/yandu/commit/e33c9c6) | 记录浏览过的课件页，支持滚轮与方向键翻页。 |
| 2026-11-23 | [c862f39](https://github.com/Speraymer/yandu/commit/c862f39) | 按课件页保存问答，按需引用同课程的相关讨论。 |
| 2026-11-23 | [2f6680b](https://github.com/Speraymer/yandu/commit/2f6680b) | 论文问答支持分页会话和相关讨论。 |
| 2026-11-23 | [7d09553](https://github.com/Speraymer/yandu/commit/7d09553) | 两个阅读器都可按阅读顺序保存选中的问答摘录。 |
| 2026-11-23 | [b353942](https://github.com/Speraymer/yandu/commit/b353942) | 提供适合阅读和编辑长笔记的大窗口。 |
| 2026-11-23 | [1077704](https://github.com/Speraymer/yandu/commit/1077704) | 课件讲解接入 Easier Paper，按需补充上下文。 |
| 2026-11-23 | [2fb60d1](https://github.com/Speraymer/yandu/commit/2fb60d1) | 支持从课件或论文选取原文，并把来源写进笔记。 |
| 2026-11-23 | [96b04a8](https://github.com/Speraymer/yandu/commit/96b04a8) | 恢复已有课件的文字选择，保留原学习进度。 |
| 2026-11-23 | [e8a37f6](https://github.com/Speraymer/yandu/commit/e8a37f6) | 支持导出、恢复完整课程项目。 |
| 2026-11-23 | [4817d78](https://github.com/Speraymer/yandu/commit/4817d78) | 两个阅读器接入同济平台，可读取账号可用模型。 |
| 2026-11-23 | [4a6cb88](https://github.com/Speraymer/yandu/commit/4a6cb88) | 论文和课程模式共享同一会话的模型凭据。 |
| 2026-11-23 | [6882767](https://github.com/Speraymer/yandu/commit/6882767) | 显示同济平台对调用网络的限制。 |
| 2026-11-23 | [74784d7](https://github.com/Speraymer/yandu/commit/74784d7) | 针对无效模型名称和纯文字请求给出对应错误提示。 |
| 2026-11-23 | [cb6971b](https://github.com/Speraymer/yandu/commit/cb6971b) | 暂时移除同济设置入口，保留底层 API 适配。 |
| 2026-11-23 | [17af57e](https://github.com/Speraymer/yandu/commit/17af57e) | 支持把论文和课程笔记整理成可编辑的格式化文本。 |
| 2026-11-23 | [38182f7](https://github.com/Speraymer/yandu/commit/38182f7) | 精简笔记整理，限制补充内容的范围。 |
| 2026-11-23 | [6bee58e](https://github.com/Speraymer/yandu/commit/6bee58e) | 支持笔记段落和列表，省略重复译名。 |
| 2026-11-23 | [1fbf987](https://github.com/Speraymer/yandu/commit/1fbf987) | 独立笔记条目编号，相关摘录合并。 |
| 2026-11-24 | [efb2b57](https://github.com/Speraymer/yandu/commit/efb2b57) | 保留课程导入反馈，支持移动端选择数据包。 |
| 2026-11-24 | [a12d4d8](https://github.com/Speraymer/yandu/commit/a12d4d8) | 调整二进制资料的存储方式以兼容 Safari。 |
| 2026-11-27 | [4182365](https://github.com/Speraymer/yandu/commit/4182365) | 支持把整张课件页作为图像摘录存入笔记。 |
| 2026-11-27 | [1604b5b](https://github.com/Speraymer/yandu/commit/1604b5b) | DeepSeek Flash 的课程问答可附当前页图片。 |
| 2026-11-28 | [a92cc66](https://github.com/Speraymer/yandu/commit/a92cc66) | 保留课件超链接和页内跳转，支持触摸及拖选。 |
| 2026-11-28 | [0415ace](https://github.com/Speraymer/yandu/commit/0415ace) | 恢复同济模型选择，增加纯文字连通性测试。 |
| 2026-11-28 | [a3bf6a9](https://github.com/Speraymer/yandu/commit/a3bf6a9) | 提问框旁显示附图开关，Flash 默认开启图片输入。 |
| 2026-11-28 | [0004078](https://github.com/Speraymer/yandu/commit/0004078) | 合并主线分支。 |
| 2026-11-28 | [325503b](https://github.com/Speraymer/yandu/commit/325503b) | 整理笔记时保留课件图片和相关图注。 |
| 2026-11-28 | [dd285f7](https://github.com/Speraymer/yandu/commit/dd285f7) | 两个阅读器再次收起同济入口，服务商回退至 DeepSeek。 |
| 2026-11-29 | [0dbc7eb](https://github.com/Speraymer/yandu/commit/0dbc7eb) | Easier Paper 讲解引入八个阅读方向。 |
| 2026-11-29 | [cd5b25a](https://github.com/Speraymer/yandu/commit/cd5b25a) | 八个方向可按问题灵活组合。 |
| 2026-11-29 | [750010a](https://github.com/Speraymer/yandu/commit/750010a) | 明确每个方向都可单独使用。 |
| 2026-11-29 | [bd936cd](https://github.com/Speraymer/yandu/commit/bd936cd) | 论文与课程提问支持语音输入。 |
| 2026-11-29 | [a713814](https://github.com/Speraymer/yandu/commit/a713814) | 课程问答支持引用选中的课件原文。 |
| 2026-11-30 | [7765204](https://github.com/Speraymer/yandu/commit/7765204) | 通过 PR #1 接入 Cloudflare 账号和阅读进度同步。 |
| 2026-11-30 | [7058048](https://github.com/Speraymer/yandu/commit/7058048) | 自动补译缺失片段，其他页面可继续翻译。 |
| 2026-11-30 | [f695965](https://github.com/Speraymer/yandu/commit/f695965) | 修复已有资料第一页的进度同步。 |
| 2026-12-02 | [f7f8a79](https://github.com/Speraymer/yandu/commit/f7f8a79) | 限制平板登录请求等待时间，登录后优先恢复云端进度。 |
| 2026-12-02 | [4fd85cb](https://github.com/Speraymer/yandu/commit/4fd85cb) | 限定分配的四位数同步账号，区分待上传记录。 |
| 2026-12-02 | [a6c9e92](https://github.com/Speraymer/yandu/commit/a6c9e92) | 扩大平板翻页按钮，支持手势翻页。 |
| 2026-12-02 | [9291063](https://github.com/Speraymer/yandu/commit/9291063) | 账号云端书架可保存论文包和课程资料。 |
| 2026-12-02 | [715eadb](https://github.com/Speraymer/yandu/commit/715eadb) | 修复浏览器和 PDF 工作线程缺少 Map 方法导致的绘制失败。 |
| 2026-12-03 | [db69678](https://github.com/Speraymer/yandu/commit/db69678) | 引用原文和追问时附带分页全文。 |
