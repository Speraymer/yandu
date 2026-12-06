# 研读 Codex 桥接 v1.2.0

这是运行在每位用户自己电脑上的开源适配器。使用 Codex 已登录的 ChatGPT 订阅，只监听 `127.0.0.1:18771`，不需要打开 Codex 桌面窗口。当前支持文字；模型和用量以订阅权限为准。

## Windows 一键安装（推荐）

下载 [一键安装包](https://github.com/Speraymer/yandu/releases/download/v1.41.0/YanduGPTBridgeSetup.exe)，安装后登录自己的 GPT 订阅，点击「打开研读并配对」，在研读里确认设置。[完整安装说明](installer/README.md)。

## 从源码配置

需要 Agent 自动安装时使用 [Agent 安装流程 v1.0.0](AGENTS.md) 和 `agent-setup.ps1`，它会下载清单固定的独立安装包。下面的 `install.ps1` 用于已经安装 Python 与 Codex 的源码用户。

1. 安装 Python 3.10+ 和支持 `exec --ignore-user-config` 的 Codex CLI，确保 `python`、`codex` 可从 PowerShell 运行。
2. 下载并保留本目录全部文件。在此目录运行 `powershell -ExecutionPolicy Bypass -File .\install.ps1`。未登录时按 Codex 提示用自己的 ChatGPT 订阅登录；已使用 API Key 登录时需先手动运行 `codex login` 切换到 ChatGPT。
3. 打开研读的「AI 设置」，选择「Codex 订阅（本机桥接）」。填写安装程序显示的配对码，勾选记住配对码。读取模型列表后，从「订阅模型」与「思考强度」下拉框选择，应用设置。浏览器询问本地网络访问时允许。

之后 Windows 登录时自动启动桥接，直接打开研读即可。使用时电脑不能休眠，后台桥接必须在线；本机连接 OpenAI 依赖代理时须保持代理运行。登录失效时重新运行 `codex login`。没有安装自动启动时可运行 `start.ps1`。

配对码只用于访问本机桥接，不是 OpenAI 凭据。代码保存在当前用户的 `%LOCALAPPDATA%\YanduCodexBridge\pairing-code.txt`；不要分享。可用 `python bridge.py --show-code` 再次查看。订阅凭据由 Codex 管理，不提供给研读网页。

取消自动启动：将 Windows 启动文件夹内 `YanduCodexBridge.vbs` 改名为 `YanduCodexBridge.vbs.disabled`，并停止对应的 `python bridge.py` 进程。重新运行安装程序可恢复。安装程序修改已有启动项前会备份。

网页通过本机通信页面连接桥接，双向校验来源；配对码仍由本机接口验证。直接调用接口的方式保持不变。

## 接口

`POST http://127.0.0.1:18771/v1/chat/completions`，请求头 `Authorization: Bearer <本机配对码>`、`Content-Type: application/json`。

```json
{"model":"default","messages":[{"role":"user","content":"解释这段文字"}],"stream":false,"reasoning_effort":"high"}
```

思考强度可选，必须使用该模型支持的档位；省略时保留 Codex 默认行为。

`POST /v1/models` 接受空 JSON 对象 `{}`，使用相同的配对鉴权与来源限制，通过 Codex app-server 的 `model/list` 返回当前账号的模型元数据：`id`、`display_name`、`is_default`、`supported_reasoning_efforts` 和 `default_reasoning_effort`。此请求不会发送学习材料或生成回答。`GET /health` 返回服务标识、版本、忙碌状态和进程号；`POST /shutdown` 需要相同的本机配对鉴权，忙碌时拒绝停止。更新已有桥接时替换本目录文件并重新启动，原配对码与 Codex 登录保留。

返回 OpenAI Chat Completions 的 `choices[0].message.content`。一次处理一个请求，忙碌返回 429；最大请求 8 MiB，执行超时 140 秒。不自动重试生成。研读论文页、课程页及本机 8000 端口开发环境允许访问；其他客户端须在源码 `ALLOWED` 中明确加入自己的网页来源，并发送对应 Origin。无来源、错误 Host 或错误配对码均拒绝。

每次请求启动独立的临时 Codex 会话，忽略用户配置及规则，禁用 shell、Apps、网页搜索和目录说明文件，采用只读沙箱。学习材料和回答通过标准输入输出传输，不写入桥接日志。订阅超额或连接失败不会自动切换到付费 API。首版不支持流式输出与图片输入。

这个开源本地桥接不能直接作为集中托管服务发布。托管或商业服务需要走官方 [Sign in with ChatGPT](https://learn.chatgpt.com/docs/app-server) 接入流程。
