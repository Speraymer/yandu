# 研读版本记录

当前版本 **v1.46.0**。2026-11-20 首次公开发布为 v1.0.0。以下按主线可达提交的拓扑顺序回算，累计 1 次首发、46 次兼容功能、31 次修订和 1 次合并。表中历史编号用于追溯产品演进，平行分支按表中顺序累计，不代表每条提交都曾独立部署或打标签。

v1.45.1（2026-12-12）：校正同一标题带编号/不带编号的重复输出，以及同页可唯一定位的标题 ID 偏移；标注后核对额外标题，排除图内符号和图注误判。结构版本 v2 优先于旧标记保存与云端合并，合并分离的章节编号和标题显示。使用 DeepSeek 官方真实跑通 CUT3R 17 页 995 片段、StreamVGGT 18 页 875 片段，复用原译文并验证阅读包及网页排版。

v1.45.0（2026-12-12）：论文和课程共用可命名的多 API 模型列表，显示来源域名和模型 ID，提问处直接切换；每项独立保存密钥、地址和订阅思考强度，支持读取模型列表、复制、编辑及自动迁移原配置。

v1.44.4（2026-12-12）：云端读取在主线路迟滞或故障时自动切换备用线路，记住可用入口并取消多余请求；保留登录状态、本机进度及写入版本保护。论文、课程和云端书架共用。

v1.42.1（2026-12-06）：结构解析兼容标题空格、标点边界和层级差异，按全文章节标记统一排版；只补缺失的内容标记，按批次保留本机解析进度，失败时显示具体原因与位置。

v1.42.0（2026-12-06）：发布 Agent 安装流程 v1.0.0，仓库提供自动安装脚本、固定安装包清单、AGENTS.md 入口和网站 llms.txt。支持安装校验、后台启动、本人订阅登录衔接和浏览器配对交接；安装包继续使用 v1.0.0，桥接与管理程序继续使用 v1.2.0。

v1.41.0（2026-12-06）：首次发布 Windows 一键安装程序 v1.0.0，内置独立运行环境；桥接 v1.2.0 支持后台管理、个人订阅登录、启动项管理和卸载到回收站，网页支持安装程序预填配对。

v1.40.0（2026-12-06）：桥接 v1.1.0 从已登录订阅读取模型列表、默认模型及每个模型支持的思考强度。论文和课程设置支持下拉选择并共享到翻译、笔记整理与实际问答。

v1.39.5（2026-12-06）：同步论文与课程入口脚本缓存版本，修复页面更新后仍执行旧模型接口代码的问题。

v1.39.4（2026-12-06）：桥接 v1.0.2 为网页采用本机通信页面，校验消息来源和配对码，避免跨域预检兼容性问题。

v1.39.3（2026-12-06）：本机桥接 v1.0.1 修正 204 预检响应不应包含正文的协议问题。

v1.39.2（2026-12-06）：论文与课程页的连接策略加入固定本机桥接地址，修复网页在发出请求前阻止订阅问答的问题。

v1.39.1（2026-12-06）：刷新笔记与课件模块缓存，确保共用订阅配对状态。

v1.39.0（2026-12-06）：新增 Codex 订阅本机桥接，论文、课程、翻译、图解和笔记共用；支持 Windows 登录时自动启动、个人配对码及非流式 OpenAI 兼容文字接口。

同一提交按影响最高的一项计一次。新增用户能力升次版本，修复或调整已有行为升修订号，新增功能时修订号归零。两次暂时收起不可用的同济入口按修订计，保留了接口适配和已有数据。没有发现要求用户迁移已有资料或接入协议的破坏性改动。纯合并、补记版本及说明性修改不升号。

云同步开发分支提交 [28a6e64](https://github.com/Speraymer/yandu/commit/28a6e64) 与 PR #1 合入后的 7765204 文件树完全相同，只在主线计一次。0004078 合并前两个分支时解决了冲突，两边的功能已分别计入。

| 日期 | 提交 | 类型 | 累计版本 | 修改 |
| --- | --- | --- | --- | --- |
| 2026-11-20 | [00e0e54](https://github.com/Speraymer/yandu/commit/00e0e54) | 首发 | 1.0.0 | 发布本地优先的双语 PDF 论文阅读器。 |
| 2026-11-20 | [f08ce02](https://github.com/Speraymer/yandu/commit/f08ce02) | 功能 | 1.1.0 | 允许用户在受信任的浏览器记住个人模型密钥。 |
| 2026-11-20 | [04e9fae](https://github.com/Speraymer/yandu/commit/04e9fae) | 功能 | 1.2.0 | 导入已有的本地书架。 |
| 2026-11-20 | [61e486d](https://github.com/Speraymer/yandu/commit/61e486d) | 功能 | 1.3.0 | 支持引用 AI 回答，新增日间和夜间主题。 |
| 2026-11-20 | [b2d1c0e](https://github.com/Speraymer/yandu/commit/b2d1c0e) | 修订 | 1.3.1 | 修复滚动问答区的数学公式辅助层溢出。 |
| 2026-11-20 | [0883078](https://github.com/Speraymer/yandu/commit/0883078) | 功能 | 1.4.0 | 发送后清空待引用内容，并在问答历史保留引文。 |
| 2026-11-20 | [0ec828f](https://github.com/Speraymer/yandu/commit/0ec828f) | 功能 | 1.5.0 | 支持导出和导入单篇论文及阅读进度。 |
| 2026-11-20 | [f0f8d17](https://github.com/Speraymer/yandu/commit/f0f8d17) | 功能 | 1.6.0 | 固定阅读视口，改善问答排版。 |
| 2026-11-20 | [881050e](https://github.com/Speraymer/yandu/commit/881050e) | 功能 | 1.7.0 | 支持按问题浏览会话历史，角色标签随消息滚动。 |
| 2026-11-20 | [6d9d9f3](https://github.com/Speraymer/yandu/commit/6d9d9f3) | 功能 | 1.8.0 | 支持拖动论文与问答栏的分界线。 |
| 2026-11-23 | [5d1ac43](https://github.com/Speraymer/yandu/commit/5d1ac43) | 功能 | 1.9.0 | 新增课程项目，可结合当前课件页提问。 |
| 2026-11-23 | [bee23c9](https://github.com/Speraymer/yandu/commit/bee23c9) | 功能 | 1.10.0 | 支持拖入论文和课件文件。 |
| 2026-11-23 | [e33c9c6](https://github.com/Speraymer/yandu/commit/e33c9c6) | 功能 | 1.11.0 | 记录浏览过的课件页，支持滚轮与方向键翻页。 |
| 2026-11-23 | [c862f39](https://github.com/Speraymer/yandu/commit/c862f39) | 功能 | 1.12.0 | 按课件页保存问答，按需引用同课程的相关讨论。 |
| 2026-11-23 | [2f6680b](https://github.com/Speraymer/yandu/commit/2f6680b) | 功能 | 1.13.0 | 论文问答支持分页会话和相关讨论。 |
| 2026-11-23 | [7d09553](https://github.com/Speraymer/yandu/commit/7d09553) | 功能 | 1.14.0 | 两个阅读器都可按阅读顺序保存选中的问答摘录。 |
| 2026-11-23 | [b353942](https://github.com/Speraymer/yandu/commit/b353942) | 功能 | 1.15.0 | 提供适合阅读和编辑长笔记的大窗口。 |
| 2026-11-23 | [1077704](https://github.com/Speraymer/yandu/commit/1077704) | 功能 | 1.16.0 | 课件讲解接入 Easier Paper，按需补充上下文。 |
| 2026-11-23 | [2fb60d1](https://github.com/Speraymer/yandu/commit/2fb60d1) | 功能 | 1.17.0 | 支持从课件或论文选取原文，并把来源写进笔记。 |
| 2026-11-23 | [96b04a8](https://github.com/Speraymer/yandu/commit/96b04a8) | 修订 | 1.17.1 | 恢复已有课件的文字选择，保留原学习进度。 |
| 2026-11-23 | [e8a37f6](https://github.com/Speraymer/yandu/commit/e8a37f6) | 功能 | 1.18.0 | 支持导出、恢复完整课程项目。 |
| 2026-11-23 | [4817d78](https://github.com/Speraymer/yandu/commit/4817d78) | 功能 | 1.19.0 | 两个阅读器接入同济平台，可读取账号可用模型。 |
| 2026-11-23 | [4a6cb88](https://github.com/Speraymer/yandu/commit/4a6cb88) | 功能 | 1.20.0 | 论文和课程模式共享同一会话的模型凭据。 |
| 2026-11-23 | [6882767](https://github.com/Speraymer/yandu/commit/6882767) | 修订 | 1.20.1 | 显示同济平台对调用网络的限制。 |
| 2026-11-23 | [74784d7](https://github.com/Speraymer/yandu/commit/74784d7) | 修订 | 1.20.2 | 针对无效模型名称和纯文字请求给出对应错误提示。 |
| 2026-11-23 | [cb6971b](https://github.com/Speraymer/yandu/commit/cb6971b) | 修订 | 1.20.3 | 暂时移除同济设置入口，保留底层 API 适配。 |
| 2026-11-23 | [17af57e](https://github.com/Speraymer/yandu/commit/17af57e) | 功能 | 1.21.0 | 支持把论文和课程笔记整理成可编辑的格式化文本。 |
| 2026-11-23 | [38182f7](https://github.com/Speraymer/yandu/commit/38182f7) | 修订 | 1.21.1 | 精简笔记整理，限制补充内容的范围。 |
| 2026-11-23 | [6bee58e](https://github.com/Speraymer/yandu/commit/6bee58e) | 功能 | 1.22.0 | 支持笔记段落和列表，省略重复译名。 |
| 2026-11-23 | [1fbf987](https://github.com/Speraymer/yandu/commit/1fbf987) | 修订 | 1.22.1 | 独立笔记条目编号，相关摘录合并。 |
| 2026-11-24 | [efb2b57](https://github.com/Speraymer/yandu/commit/efb2b57) | 修订 | 1.22.2 | 保留课程导入反馈，支持移动端选择数据包。 |
| 2026-11-24 | [a12d4d8](https://github.com/Speraymer/yandu/commit/a12d4d8) | 修订 | 1.22.3 | 调整二进制资料的存储方式以兼容 Safari。 |
| 2026-11-27 | [4182365](https://github.com/Speraymer/yandu/commit/4182365) | 功能 | 1.23.0 | 支持把整张课件页作为图像摘录存入笔记。 |
| 2026-11-27 | [1604b5b](https://github.com/Speraymer/yandu/commit/1604b5b) | 功能 | 1.24.0 | DeepSeek Flash 的课程问答可附当前页图片。 |
| 2026-11-28 | [a92cc66](https://github.com/Speraymer/yandu/commit/a92cc66) | 功能 | 1.25.0 | 保留课件超链接和页内跳转，支持触摸及拖选。 |
| 2026-11-28 | [0415ace](https://github.com/Speraymer/yandu/commit/0415ace) | 功能 | 1.26.0 | 恢复同济模型选择，增加纯文字连通性测试。 |
| 2026-11-28 | [a3bf6a9](https://github.com/Speraymer/yandu/commit/a3bf6a9) | 功能 | 1.27.0 | 提问框旁显示附图开关，Flash 默认开启图片输入。 |
| 2026-11-28 | [0004078](https://github.com/Speraymer/yandu/commit/0004078) | 合并 | 1.27.0 | 合并主线分支。 |
| 2026-11-28 | [325503b](https://github.com/Speraymer/yandu/commit/325503b) | 功能 | 1.28.0 | 整理笔记时保留课件图片和相关图注。 |
| 2026-11-28 | [dd285f7](https://github.com/Speraymer/yandu/commit/dd285f7) | 修订 | 1.28.1 | 两个阅读器再次收起同济入口，服务商回退至 DeepSeek。 |
| 2026-11-29 | [0dbc7eb](https://github.com/Speraymer/yandu/commit/0dbc7eb) | 功能 | 1.29.0 | Easier Paper 讲解引入八个阅读方向。 |
| 2026-11-29 | [cd5b25a](https://github.com/Speraymer/yandu/commit/cd5b25a) | 修订 | 1.29.1 | 八个方向可按问题灵活组合。 |
| 2026-11-29 | [750010a](https://github.com/Speraymer/yandu/commit/750010a) | 修订 | 1.29.2 | 明确每个方向都可单独使用。 |
| 2026-11-29 | [bd936cd](https://github.com/Speraymer/yandu/commit/bd936cd) | 功能 | 1.30.0 | 论文与课程提问支持语音输入。 |
| 2026-11-29 | [a713814](https://github.com/Speraymer/yandu/commit/a713814) | 功能 | 1.31.0 | 课程问答支持引用选中的课件原文。 |
| 2026-11-30 | [7765204](https://github.com/Speraymer/yandu/commit/7765204) | 功能 | 1.32.0 | 通过 PR #1 接入 Cloudflare 账号和阅读进度同步。 |
| 2026-11-30 | [7058048](https://github.com/Speraymer/yandu/commit/7058048) | 修订 | 1.32.1 | 自动补译缺失片段，其他页面可继续翻译。 |
| 2026-11-30 | [f695965](https://github.com/Speraymer/yandu/commit/f695965) | 修订 | 1.32.2 | 修复已有资料第一页的进度同步。 |
| 2026-12-02 | [f7f8a79](https://github.com/Speraymer/yandu/commit/f7f8a79) | 修订 | 1.32.3 | 限制平板登录请求等待时间，登录后优先恢复云端进度。 |
| 2026-12-02 | [4fd85cb](https://github.com/Speraymer/yandu/commit/4fd85cb) | 修订 | 1.32.4 | 限定分配的四位数同步账号，区分待上传记录。 |
| 2026-12-02 | [a6c9e92](https://github.com/Speraymer/yandu/commit/a6c9e92) | 功能 | 1.33.0 | 扩大平板翻页按钮，支持手势翻页。 |
| 2026-12-02 | [9291063](https://github.com/Speraymer/yandu/commit/9291063) | 功能 | 1.34.0 | 账号云端书架可保存论文包和课程资料。 |
| 2026-12-02 | [715eadb](https://github.com/Speraymer/yandu/commit/715eadb) | 修订 | 1.34.1 | 修复浏览器和 PDF 工作线程缺少 Map 方法导致的绘制失败。 |
| 2026-12-03 | [db69678](https://github.com/Speraymer/yandu/commit/db69678) | 功能 | 1.35.0 | 引用原文和追问时附带分页全文。 |
| 2026-12-04 | [8b2dddd](https://github.com/Speraymer/yandu/commit/8b2dddd) | 功能 | 1.36.0 | 将网页模型自主生成的 Three.js 图解纳入论文与课程问答，支持独立 HTML；重新接入同济平台的模型选择、测试与设置恢复。 |
| 2026-12-05 | [v1.36.1](https://github.com/Speraymer/yandu/releases/tag/v1.36.1) | 修订 | 1.36.1 | 翻译和问答按账号、论文逐条同步；打开本地 PDF 或云端阅读包时合并云端记录。 |
| 2026-12-05 | [v1.36.2](https://github.com/Speraymer/yandu/releases/tag/v1.36.2) | 修订 | 1.36.2 | 论文位置和课件学习状态按云端版本保存，返回页面时重新读取，拒绝旧设备延迟写入；重复登录等待在途问答保存，已打开的论文自动补读新回答。 |
| 2026-12-05 | [v1.36.3](https://github.com/Speraymer/yandu/releases/tag/v1.36.3) | 修订 | 1.36.3 | 按全文 PDF 字号与重复边栏校对译文排版，分列可识别的附注。 |
| 2026-12-06 | [v1.37.0](https://github.com/Speraymer/yandu/releases/tag/v1.37.0) | 功能 | 1.37.0 | 在提问中点名书架论文，可结合论文原文与该篇已有问答进行比较。 |
| 2026-12-06 | [v1.38.0](https://github.com/Speraymer/yandu/releases/tag/v1.38.0) | 功能 | 1.38.0 | 全文翻译后由模型通读并解析章节层级，逐段标定全部译文后生成排版；拆分段首小标题与正文，校验文字完整性，结构标记随本机、阅读包和云端记录保存。 |

| 2026-12-06 | [704dbfd](https://github.com/Speraymer/yandu/commit/704dbfd) | 功能 | 1.39.0 | 新增订阅账号的 Codex 本机桥接，论文、课程与笔记共用。 |
| 2026-12-06 | [ff24a77](https://github.com/Speraymer/yandu/commit/ff24a77) | 修订 | 1.39.1 | 刷新笔记和课件模块缓存。 |
| 2026-12-06 | [8b71a12](https://github.com/Speraymer/yandu/commit/8b71a12) | 修订 | 1.39.2 | 网页连接策略放行固定本机桥接地址。 |
| 2026-12-06 | [a73c7c3](https://github.com/Speraymer/yandu/commit/a73c7c3) | 修订 | 1.39.3 | 修正本机桥接的 204 预检响应。 |
| 2026-12-06 | [3dc239c](https://github.com/Speraymer/yandu/commit/3dc239c) | 修订 | 1.39.4 | 网页通过校验来源的本机页面连接桥接。 |
| 2026-12-06 | [1947d8b](https://github.com/Speraymer/yandu/commit/1947d8b) | 修订 | 1.39.5 | 更新论文与课程入口脚本的缓存版本。 |
| 2026-12-06 | [e437270](https://github.com/Speraymer/yandu/commit/e437270) | 功能 | 1.40.0 | 读取当前订阅的模型与各模型支持的思考强度，支持下拉选择并用于实际问答。 |
| 2026-12-06 | [v1.41.0](https://github.com/Speraymer/yandu/releases/tag/v1.41.0) | 功能 | 1.41.0 | 提供内置运行环境的 Windows 一键安装包与配对入口。 |
| 2026-12-06 | [v1.42.0](https://github.com/Speraymer/yandu/releases/tag/v1.42.0) | 功能 | 1.42.0 | 仓库提供 Agent 自动安装、个人订阅登录与研读配对流程。 |
| 2026-12-06 | [v1.42.1](https://github.com/Speraymer/yandu/releases/tag/v1.42.1) | 修订 | 1.42.1 | 修复结构解析因两次模型标记差异而整篇失败；保留已完成批次，补全缺失标记并显示具体错误。 |
| 2026-12-08 | [v1.43.0](https://github.com/Speraymer/yandu/releases/tag/v1.43.0) | 功能 | 1.43.0 | 论文与课程图解支持具体相机、成像平面、点云、高斯和定向连接，直接标注关系，分阶段对照、缩放及自适应取景；扩展保存与独立 HTML 导出。 |
| 2026-12-08 | [v1.44.0](https://github.com/Speraymer/yandu/releases/tag/v1.44.0) | 功能 | 1.44.0 | 同济等兼容 API 问答逐步显示正文；调整固定材料位置、消除重复课件摘录，新增本机请求耗时与用量统计；保留模型、思考强度及全文。 |
| 2026-12-08 | [v1.44.1](https://github.com/Speraymer/yandu/releases/tag/v1.44.1) | 修订 | 1.44.1 | 图解采用短名、细引线与屏幕空间避让，长说明原位展开；折叠重复图例，兼容在线历史图解和独立 HTML 导出。 |
| 2026-12-08 | [v1.44.2](https://github.com/Speraymer/yandu/releases/tag/v1.44.2) | 修订 | 1.44.2 | 图解文字固定于阅读位置，引线随对象更新；消除播放和视角变化时的跳动，提供「整理标注」手动重新摆放。 |
| 2026-12-08 | [v1.44.3](https://github.com/Speraymer/yandu/releases/tag/v1.44.3) | 修订 | 1.44.3 | 关系标注的引线精确连接实际射线中点，消除悬空偏移。 |
| 2026-12-12 | [v1.44.4](https://github.com/Speraymer/yandu/releases/tag/v1.44.4) | 修订 | 1.44.4 | 修复云端读取在线路迟滞或失败时直接报错；自动切换备用线路并保留本机进度和写入版本保护。 |
| 2026-12-12 | [v1.45.0](https://github.com/Speraymer/yandu/releases/tag/v1.45.0) | 功能 | 1.45.0 | 添加可命名的多 API 模型列表，显示来源与模型 ID；论文、课程直接切换，配置与密钥独立保存。 |
| 2026-12-12 | [v1.45.1](https://github.com/Speraymer/yandu/releases/tag/v1.45.1) | 修订 | 1.45.1 | 修复全文结构重复标题、错配片段和新旧标记合并问题；真实完成两篇论文共 35 页 1870 片段的标定与保存验证。 |
| 2026-12-12 | [v1.45.2](https://github.com/Speraymer/yandu/releases/tag/v1.45.2) | 修订 | 1.45.2 | 精简模型列表来源说明，保留来源名称，移除域名和网址。 |
| 2026-12-12 | [v1.45.3](https://github.com/Speraymer/yandu/releases/tag/v1.45.3) | 修订 | 1.45.3 | 模型列表仅显示自定义名称和来源；移除重复模型 ID，核验切换 API 后的本篇历史及跨论文问答读取。 |
| 2026-12-15 | [v1.45.4](https://github.com/Speraymer/yandu/releases/tag/v1.45.4) | 修订 | 1.45.4 | 移除论文、引文和课程问答自动生成的 Three.js 场景，避免用无关的几何体解释概念。历史图解可单独打开和下载。 |
| 2026-12-16 | [v1.46.0](https://github.com/Speraymer/yandu/releases/tag/v1.46.0) | 功能 | 1.46.0 | 课程列表直接恢复云端课程，已关联的课程自动备份问答和笔记，支持断点续传和查看历史备份。大文件分库存放，保留原书架和进度。 |
