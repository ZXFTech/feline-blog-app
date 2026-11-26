# 本地博客对接线上 User Center

博客运行在 development，中心目标为 production。SDK `0.1.10` 通过授权码流程和 S256 PKCE 接回博客。SDK 校验 state、nonce、签名 ID Token 和主体，并以 issuer 派生的 provider ID 与 sub 查找本地 Account。同一邮箱不会触发账号关联。

博客使用本地 PostgreSQL、独立会话密钥和数据库会话。登录后继续执行博客资料、角色和安装阶段的准入规则。`/api/auth/get-session` 可确认本地会话。`/profile` 会按用户资料和安装状态决定能否进入。退出操作撤销当前博客会话。

## 应用登记

在[线上开发者控制台](https://auth.zhaosie.com/developer/apps)登记专供本地博客使用的「本地开发」「服务端 Web」应用。

| 字段 | 值 |
| --- | --- |
| 应用地址 | `https://blog.user-center.test:3445` |
| 精确回调 | `https://blog.user-center.test:3445/api/auth/callback/user-center-98a220d64f4ba02e7d0780514ee6f98826f535588d30df723782aaf659ed0529` |
| Scope | `openid profile email` |
| Issuer | `https://auth.zhaosie.com/api/auth` |

`pnpm auth:sdk:online:registration` 使用 SDK 的 `describeRegistration` 输出完整回调，登记前即可运行。

## 本地配置

在工程根运行 `pnpm auth:sdk:online:prepare`，生成忽略目录 `.feline-blog/auth-rebuild/local-to-production-0.1.6/` 中的配置。目录保留历史名称，加载的 SDK 版本以 `package.json` 为准。

- 在 `integration.environments.json` 的 `runtimes.development.clients.production.clientId` 写入登记的 Client ID。
- 在 `.env.blog.local` 的 `LOCAL_TO_PRODUCTION_CLIENT_SECRET` 写入登记的 Client Secret。此文件由服务端启动器读取。
- 生成器填充独立的 `PLATFORM_DEVELOPMENT_SESSION_SECRET`。数据库初始化填充 `PLATFORM_DEVELOPMENT_DATABASE_URL` 和 `PLATFORM_DEVELOPMENT_POSTGRES_SSL_CA`。
- `USER_CENTER_CONFIG_FILE=integration.environments.json` 按 `.env.blog.local` 所在目录解析。运行选择使用 `USER_CENTER_RUNTIME_ENVIRONMENT=development` 和 `USER_CENTER_TARGET_ENVIRONMENT=production`。
- 本地 PostgreSQL 绑定 `127.0.0.1:54332`、`feline_blog_sdk_online_dev` 和 `blog_sdk_online_runtime`。连接串必须匹配这四项。维护连接由迁移命令从 `.env.maintenance.local` 单独读取。

已使用旧 `integration.profiles.json` 的安装可继续沿用原配置和本地会话密钥。公开模板位于 `config/user-center.online.profiles.example.json` 和 `config/user-center.online.env.example`。

## HTTPS 与启动

在 Windows hosts 中添加 `127.0.0.1 blog.user-center.test`。用本机已信任的开发 CA 给 `blog.user-center.test` 签发证书，在 `.feline-blog/auth-rebuild/local/tls/` 放置 `blog.pem`、`blog-key.pem` 和公共证书 `rootCA.pem`。mkcert 的 CA 私钥留在本机的 CA 目录。若仓库原先使用的 mkcert 路径已移动，令 `FELINE_LOCAL_MKCERT` 指向已校验的 Windows mkcert 可执行文件。使用自定义 CA 位置时让 `CAROOT` 指向该工具的 CA 目录。相关命令见 [mkcert 官方文档](https://github.com/FiloSottile/mkcert)。

首次配置独立库时运行前两条数据库命令。迁移命令使用 Node 22.21.1，复用当前 Prisma 迁移链和本地运行权限。

```powershell
pnpm auth:sdk:online:db:setup
pnpm auth:sdk:online:db:migrate
pnpm auth:sdk:online:db:check
pnpm auth:sdk:online:metadata
pnpm auth:sdk:online:check
pnpm auth:sdk:online:dev
```

`metadata` 只读取公开 Discovery 和 JWKS，可以在填写 Client 凭据前运行。`check` 核对配置和本地文件。`dev` 还核对本地解析、数据库可用性和线上中心环境声明。生产中心通过 [OIDC Discovery](https://auth.zhaosie.com/api/auth/.well-known/openid-configuration) 声明 issuer 和 production 环境。

## 开放本地业务

新库完成迁移后先进入 `awaiting_root`。使用现有首位管理员候选账号登录，确认邮箱、完成博客资料，并保持本地会话有效。在「账号与安全」页查看该账号的本地用户 ID。

```powershell
pnpm auth:sdk:online:initialize --user-id <本地用户ID>
```

命令核验 3445 对应的专用 Docker PostgreSQL、TLS 和维护角色。它使用明确指定的本地用户 ID，按现有规则核验邮箱、资料、中心身份和会话。符合条件时，在同一事务中授予该用户 ROOT，并将本地安装状态设为 `ready_local`。当前用户 ID、中心映射、会话和业务资料继续使用原记录。对同一已初始化账号再次运行返回 `ALREADY_READY`。

`ready_local` 只让这套本地库开放业务。首页和博客使用该库的数据，应用继续通过线上 User Center 登录。生产开放仍使用既有恢复和审核流程。

## 验收

1. 打开 `https://blog.user-center.test:3445/login?returnTo=%2Fprofile`，点击「使用用户中心登录」，在中心登录并确认授权。
2. 回到博客后刷新 `/profile`，按资料和安装阶段检查实际落点。新库处于 `awaiting_root` 时，从回跳页面和 `/api/auth/get-session` 核对会话，业务页面继续执行已有门禁。
3. 点击博客本地退出，再访问 `/api/auth/get-session` 和 `/profile`，核对会话清除和登录跳转。
4. 注册场景用可实际收信的测试邮箱，在中心完成邮件验证后主动登录。等待邮件期间若授权过期，回到博客重新点击登录。

SDK 0.1.6 的历史授权和退出结果保存在[先前的联调记录](../reviews/2026-11-05-sdk-online-local-auth-roundtrip.md)。
