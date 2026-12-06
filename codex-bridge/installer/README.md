# 研读 GPT 订阅桥接安装程序 v1.0.0

这是 Windows 一键安装程序的首次发布。桥接与管理程序为 v1.2.0，支持研读的论文和课程入口。

## 使用

1. 下载并双击 [YanduGPTBridgeSetup.exe](https://github.com/Speraymer/yandu/releases/download/v1.41.0/YanduGPTBridgeSetup.exe)，点击「一键安装」。支持 64 位 Windows 10/11，无需管理员权限，不需要预先安装 Python、Node.js 或 Codex。安装包约 200 MB，安装约需 600 MB 空间。
2. 在管理窗口点击「登录 GPT 订阅」，在 OpenAI 打开的官方页面登录自己的 ChatGPT 账号。无需 API Key，使用量按个人订阅执行。
3. 点击「打开研读并配对」。研读会预填本机配对码；选择模型和思考强度后点击「应用设置」。浏览器询问本地网络访问时选择允许。

配对码通过网址片段传入，网页读取后立即移除，不放在查询参数中，不发送给 GitHub Pages。用户仍需在设置中确认保存。换浏览器时可再次点击「打开研读并配对」。

管理程序可从 Windows 开始菜单的「研读 GPT 订阅桥接」打开。关闭窗口后桥接仍在后台运行，可在管理程序中停止服务、取消 Windows 登录时自动启动或卸载。卸载把程序放入回收站，并保留本机登录和配对信息。使用研读时电脑及桥接需要运行；连接 OpenAI 依赖代理时，代理也需要运行。

本程序由研读项目提供，未进行代码签名。Python 与 Codex 来自官方发行包，安装前验证固定 SHA-256；这不等同于安装程序具有发布者数字签名。

验证范围：已在独立目录完成解包、组件启动、后台服务、配对校验与停止测试，测试时 PATH 不含预装 Python 或 Codex。尚未在另一台全新电脑完成首次交互登录及订阅问答。

## 让 Agent 安装

将研读仓库链接交给 Agent，要求按 [Agent 安装流程 v1.0.0](../AGENTS.md) 安装并连接研读。流程、自动脚本和安装包清单都随仓库提供，安装包本体保存在本仓库 Releases。Agent 可自动下载并验证 SHA-256、释放运行环境、设置后台启动和生成本机配对链接；首次订阅登录由本人完成，浏览器按权限提示确认后再验证问答。

## 文件与个人信息

程序安装到 `%LOCALAPPDATA%\YanduCodexBridge\app`。登录凭据由 Codex 管理，放在 `%LOCALAPPDATA%\YanduCodexBridge\codex-home`；配对码放在同目录的 `pairing-code.txt`。每位用户首次登录自己的账号，安装包不包含制作人的账号、配对码或 API Key，也不修改用户其他 Codex 配置。

更新安装时保留原程序目录备份，保留登录和配对码。自动启动项只写当前用户的注册表，原值备份在数据目录；旧版桥接的启动脚本移到 `backups`。程序与运行环境的许可证随安装保留。

## 运行环境

| 组件 | 固定版本 | 来源 |
| --- | --- | --- |
| Python embeddable x64 | 3.14.10 | [Python 官方下载](https://www.python.org/ftp/python/3.14.10/) |
| Codex CLI Windows x64 | 0.174.0 | [OpenAI 官方发行](https://github.com/openai/codex/releases/tag/rust-v0.174.0) |

`sources.json` 保存来源 URL 与 SHA-256。安装环境随包提供，安装时无需下载；登录和问答需要联网。仅支持本机与开源客户端使用，不是集中托管的订阅转售接口。

## 构建与隔离检查

在 Windows、Python 3.11+ 和系统自带 .NET Framework 编译器可用的环境中运行：

```powershell
python codex-bridge/installer/build.py --cache work/installer-build --out outputs/YanduGPTBridgeSetup.exe
```

构建脚本只取固定版本的官方发行包并验证 SHA-256，输出安装 EXE 和校验文件。构建缓存包含软件发行包，不收集本机 Codex 用户目录。

开发检查可用 `YanduGPTBridgeSetup.exe --prepare <隔离目录> --error-file <错误日志>`，只释放并检查运行环境，不启动界面、不写自动启动项和开始菜单，不登录账号。释放后的 `YanduBridge.exe --background --data-dir <隔离数据目录> --port 18772` 可验证独立启动；测试结束后用对应端口的配对码调用 `/shutdown`。正式用户直接双击安装包即可。
