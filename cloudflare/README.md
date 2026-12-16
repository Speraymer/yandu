# 研读进度接口

独立 Cloudflare Worker 提供账号注册、登录和进度同步；D1 保存用户、会话及进度。网页仍由 GitHub Pages 提供。只有数据库中 `can_sync=1` 的账号可以访问进度接口，普通注册账号只能使用网页的本机存储。

`schema.sql` 创建数据表。`seed-owner.mjs` 从标准输入读取管理员密码并生成一次性 SQL，源码不包含密码。部署时在 Cloudflare 账号中创建 D1，填入 `wrangler.jsonc` 的数据库 ID，先执行表结构和管理员种子，再部署 Worker。Worker URL 需同步写入网站 `account.js` 和两页的内容安全策略。不要把种子 SQL 或数据库导出提交到 Git。

接口：`POST /api/register`、`POST /api/login`、`GET /api/session`、`POST /api/logout`、`GET|PUT /api/progress/{paper|course}/{64位哈希}`。会话令牌仅在登录响应中返回，数据库只存其 SHA-256 摘要。密码使用加盐 PBKDF2-SHA-256 摘要。接口按请求来源和 IP 限制登录频率；写入权限始终由服务端查询 `can_sync` 判断。

论文译文和问答使用同一 D1 的 paper_records 表，部署前执行 paper-records.sql。GET/PUT /api/paper-records/{论文 SHA-256} 在登录账号内分页读取或合并单条记录。

## 云端书架

账号、进度和文件清单保存在 DB，旧文件分块继续从 DB 读取。新文件分块写入 FILES，部署时先用 files.sql 在独立的 D1 库中建表，并配置 wrangler.jsonc 的 FILES 绑定。两个库都按登录用户 ID 隔离。部署顺序为数据库、Worker、网页。回滚网页时保留支持两个库的 Worker，保证已保存文件仍可读取。

客户端通过 POST /api/shelf/missing 检查当前账号缺少的分块，上传后再提交清单。服务端逐项核对清单，分块不全时不发布。课程清单和逐页画面分开切块，笔记长度变化不影响已有图片的复用。
