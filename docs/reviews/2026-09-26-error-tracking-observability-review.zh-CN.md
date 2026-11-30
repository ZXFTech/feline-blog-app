# 日志、告警、埋点与错误追踪专项审查

日期：2026-09-26。代码基线：`4c2e533`。本文补充[服务端能力完整性评估](./2026-09-26-server-capability-assessment.zh-CN.md)，重点回答：错误发生后，维护者能否发现、定位、关联到用户操作和部署版本，并确认修复有效。

## 1. 结论

**目前具备基础错误日志和部分安全上下文，但还没有形成完整的应用错误追踪与告警闭环。** 最明显的断点是：异常经过业务捕获后丢失定位信息；客户端错误没有集中上报；请求、业务失败与部署版本不能稳定关联；未见持续告警及通知送达验证。

部署流水线的可追溯性明显强于应用运行期：已有 checkpoint、失败代码、commit SHA、恢复阶段和留存 artifact。应复用其版本标识与脱敏原则，但这些记录不能替代上线后的错误聚合、告警和用户操作追踪。

本次审查的是仓库实现与配置，**没有读取线上 Vercel/Supabase 日志样本或控制台告警配置**，因此不对最近错误数量、线上日志保留时长、通知是否已在控制台配置作推断。文中的“未见”指仓库证据范围，不等于平台一定没有该能力。

## 2. 能力现状

| 能力 | 当前状态 | 判断 |
| --- | --- | --- |
| 服务端错误输出 | 已有 | 多数业务 catch 使用 `logger.error(safeErrorContext(...))` |
| 脱敏上下文 | 已有 | 白名单保留 operation、category、用户/资源 ID、错误类型及部分 Prisma 错误码；有测试 |
| 稳定结构化日志与级别过滤 | 不完整 | console 参数输出与字符串拼接混用；warning 走 console.log；level 不过滤 |
| 异常堆栈与根因追踪 | 不完整 | 主要业务 catch 不保留 stack/cause；普通 Error 经处理后区分度很低 |
| 请求、前后端和业务事件关联 | 未见完整实现 | 没有应用统一的 requestId、errorEventId、traceId 传播契约 |
| 服务端未处理异常集中捕获 | 未见应用接入 | 未发现 instrumentation.ts/onRequestError；框架默认输出不等于项目追踪闭环 |
| 客户端异常集中上报 | 未见 | 多数仅 browser console 或 UI 提示；Album 有局部 ErrorBoundary |
| 错误分组、首次出现和回归检测 | 未见 | 无应用错误 issue 聚合、负责人、版本回归状态的配置证据 |
| 运行指标与持续告警 | 未见完整实现 | 有发布 smoke，无持续可用性/业务失败率告警及通知演练证据 |
| 产品行为埋点 | 未见应用接入 | 无统一事件目录、成功口径、去重、数据保留策略 |
| 安全/业务操作审计 | 未见独立持久链路 | 普通错误日志无法回答全部“谁在何时修改了什么” |
| 发布故障追踪 | 已有 | CI checkpoint、failureCode、candidateSha、阶段状态及 artifact；不代表运行期监控 |

证据入口：[Logger](../../src/lib/logger/Logger.ts)、[safeErrorContext](../../src/lib/server/error.ts)、[脱敏测试](../../src/lib/server/error.test.ts)、[CI checkpoint](../../scripts/ci/checkpoint.ts)、[Staging 工作流](../../.github/workflows/staging.yml)、[依赖声明](../../package.json)、[Vercel 配置](../../vercel.json)。锁文件出现 OpenTelemetry 的可选依赖或 CLI 的 analytics 依赖，不算应用已接入。

## 3. 主要发现：按重要程度排序

### O1 · P1：已捕获错误缺少可定位的诊断信息

**位置**：`src/lib/server/error.ts:23–38`，以及各领域 Action 的 catch。

`safeErrorContext` 刻意不保留错误 message、stack、cause 和数据库详情，这符合项目禁止泄露敏感数据的规则。但普通异常可能最终只剩：

```json
{"operation":"updateDailyStatus","category":"unexpected","userId":"<内部用户标识>","errorClass":"Error"}
```

不同故障可能变成同一种记录，难以确定具体代码行、原因链或版本差异。这里只是结构示意，不是线上日志样本。Prisma 已知错误码保留得更好，但其他数据库/网络错误没有同样稳定的原因分类。

**建议**：保留现有面向用户的安全错误文案；新增经过白名单过滤的内部诊断事件，记录应用错误码、脱敏后的代码帧/根因分类和版本。不能直接把原始 Error、完整 stack、SQL、headers 或请求体全部发往日志服务。堆栈首行及 cause 也可能包含敏感内容，需要单独清洗和大小限制。

**验收**：主动触发两个不同的内部异常，能定位到不同代码位置或应用原因码；测试令牌、密码、连接串和正文均不会被采集。

### O2 · P1：只监控 HTTP 5xx 或未处理异常，会漏掉关键业务失败

**位置**：[ActionResult](../../src/lib/server/actionResult.ts)、[HTTP 状态映射](../../src/lib/response/ApiResponse.ts)、`src/db/tomatoActions.ts:89–116`、`src/hooks/usePomodoro.ts:113–173`。

大量 Action 将数据库异常转换成 `temporary_failure` 返回，而不是继续抛出。HTTP API 使用 `fromFailure` 映射 503，但 Server Action 的返回结果不能直接按同一种 HTTP 5xx 口径统计。即使增加框架级错误钩子，被 catch 后正常返回的失败也需要显式记录。

番茄钟进一步把失败转成待重试队列；用户有提示和恢复机制，却没有集中指标告诉维护者“多少条记录仍未同步、持续多久”。本地 `retryCount` 和 `eventId` 已有，可以支持后续诊断，但业务 `eventId` 不等于一次请求的 requestId。

**建议**：在业务边界记录每次操作的 outcome、耗时和安全原因码，单独统计基础设施失败、预期拒绝和幂等命中；记录离线队列积压时长、终止失败和冲突，不把每次重试都新建一条独立事故。设备离线时无法依赖实时上报，恢复网络后再汇总，并注明观测覆盖范围。

**验收**：让保存 Action 返回 `temporary_failure`，即使请求未表现为 HTTP 500，监控仍能计入失败；正常 `already_exists` 不计失败；重试成功后能标明恢复。

### O3 · P1：客户端错误主要留在用户浏览器

**位置**：[useAuth](../../src/hooks/useAuth.ts)、[日常页面](../../src/app/daily/page.tsx)、[番茄钟 Hook](../../src/hooks/usePomodoro.ts)、[Album 错误边界](../../src/app/album/_components/DemoErrorBoundary.tsx)。

未见应用级 `instrumentation-client.ts`、统一 `error`/`unhandledrejection` 上报，也未发现 `src/app/error.tsx` 或 `global-error.tsx`。Album 边界只输出组件标识、错误名和“是否存在组件堆栈”，没有真正上传堆栈，也不覆盖其他业务页面。

**影响**：用户遇到渲染崩溃、网络异常、本地存储失败时，维护者可能只能依靠截图或口头描述。服务器日志无法捕获尚未到达服务端的请求失败。

**建议**：建立客户端初始化、渲染错误边界、未处理异常/Promise 和关键已处理故障的采集入口；关联页面模板、版本、错误事件 ID；支持受控的 source map 解析。ErrorBoundary 不能代替事件回调和异步错误的捕获。接入时为同一错误设置去重，避免边界、全局监听及手动采集重复上报。

**验收**：生产构建下分别触发组件渲染、异步回调和网络失败，远端能看到对应事件、原始代码位置或可定位原因；排除浏览器扩展/常见取消请求噪声；不上传表单、页面正文或 localStorage 内容。

### O4 · P1：缺少统一关联标识与运行版本字段

**位置**：`Logger.ts:22–27`、[ActionResult](../../src/lib/server/actionResult.ts)、[API 响应](../../src/lib/response/ApiResponse.ts)、[proxy](../../src/proxy.ts)。

当前日志前缀只有 Browser/Node 和时间，没有应用环境、commit SHA、deployment ID、请求 ID。失败响应也没有可供用户反馈的诊断编号。proxy 当前主要设置 pathname，且排除 API，不足以承担所有服务端入口的统一关联。

CI 的 `candidateSha` 和 checkpoint 是发布记录，尚未建立其与业务日志的显式关联。托管平台可能自动提供部分元数据，本次未核验。

**建议**：服务端生成或严格验证 requestId，贯穿 Route Handler/Server Action 与诊断事件；必要时返回不含敏感信息的 errorEventId。客户端只能提供受限的关联候选，不能伪造服务端身份/环境字段。设置明确的 `local/staging/production` 环境，不能仅用 NODE_ENV：staging 的生产构建同样可能是 production 模式。

**验收**：一次“保存失败”的反馈编号能查到操作、部署版本、耗时和相关错误；重试拥有不同请求 ID，但保留同一个业务事件关联。

### O5 · P1：告警没有仓库可验证的送达闭环

**证据**：有 staging 发布 smoke、GitHub 状态及 artifact，但未见持续探测调度、运行期错误阈值、接收人、静默/恢复策略、升级流程和通知送达测试。GitHub/Vercel/Supabase 账号通知可能在仓库外配置，需要单独核验。

**建议**：先覆盖持续不可用、认证/数据库失败、关键保存失败；定义接收渠道、负责人和排查入口，配合聚合与恢复通知。平台日志留存、检索权限、导出或 drain 也应核实。不能把 workflow artifact 的 `retention-days: 30` 当作应用日志保留 30 天的证明。

**验收**：在隔离环境制造一次可控故障，验证监控检测、通知实际送达、链接能定位错误、恢复后闭环；另测遥测服务不可用时业务仍正常响应，避免监控故障扩大为应用故障。

### O6 · P2：日志级别与序列化实现不可靠，接告警前应修正

**位置**：`src/lib/logger/Logger.ts:15–45`。

- `level` 仅参与颜色选择，没有任何输出过滤逻辑；不是可工作的最低日志级别配置。
- `warning()` 调用 `console.log()`，平台不能仅凭 console 方法将它识别为 warning。
- `log/warning/success` 将整个 args 放入模板字符串，对象会丢失结构，可能变成 `[object Object]`；error 则采用另一种输出格式。
- 日志记录没有稳定 schema、显式 severity、大小限制及统一字段清洗入口。

**建议与验收**：规范 JSON 事件字段与 severity，保留对象结构；可配置最低级别；异常序列化失败和过大事件不会影响业务；验证 warning 的实际采集等级。是否引入日志库由实现选择决定，单纯换库不能完成集中检索和错误追踪。

### O7 · P2：预期认证失败按 ERROR 输出，容易污染错误率

**位置**：`src/lib/jwt/index.ts:17–22`。

过期、非法 token 和其他验证异常全部以原始 Error 调用 logger.error。该路径没有经过现有安全上下文函数，也没有区分预期拒绝与系统故障。不能据此断言当前泄露了 token，但输出规则不统一，且大量过期会话可能形成告警噪声。

**建议与验收**：把正常过期分类为预期认证结果；对异常失败频率建立独立安全指标；真正的密钥配置、运行故障进入 ERROR。登录密码错误不应逐条触发系统故障告警；短时异常集中失败可触发防滥用告警。不得记录原始 token 或邮箱作为指标标签。

### O8 · P2：异常处理中的二次失败与降级结果缺少诊断

**位置与具体路径**：

- `tomatoActions.ts:105–109`：在捕获唯一键冲突后执行 `findUnique`。该查询再次抛错时，不会执行后面的本地 logger；查询返回空则直接 `temporary_failure`，未记录该分支。框架可能记录未处理异常，但领域上下文不足。
- `usePomodoro.ts:172–173`：整个同步循环的异常被归为“本地同步队列暂时无法读取”，可能掩盖非存储原因；内部请求异常也被统一称为网络失败。
- `useAuth.ts:24–28`：`/api/auth/me` 非成功响应被直接当作未登录；`getCurrentUser` 数据库异常也返回 null。服务端有部分日志，但客户端降级缺少独立原因。
- `useAuth.ts:87–95`：注销未检查 HTTP 状态；接口若返回 500，客户端仍清理本地状态并跳转，不会进入 catch。

**建议与验收**：补齐二次数据库异常、业务失败返回和 HTTP 非成功分支的原因分类；保留恢复行为，避免将预期离线当作崩溃；每种失败有唯一诊断事件或明确归属，且不重复记录。

### O9 · P2：数据库只有连接保护，缺少运行容量与慢操作观测

**位置**：[PostgreSQL runtime](../../src/db/postgres/runtime.ts)、[连接配置](../../src/db/postgres/config.ts)。

已有连接池、TLS、连接/查询超时。未见应用级连接池等待、查询耗时分布、超时率、慢操作聚合和池异常诊断接入。数据库管理/连接检查脚本是按需工具，不是持续采样。

**建议与验收**：先按业务 operation 记录耗时及数据库失败类型，观测连接总数/空闲/等待等必要指标；明确托管数据库侧已有指标能覆盖什么；慢操作诊断不得输出带参数的原始 SQL。用受控延迟和连接压力验证指标变化，再决定索引和容量调整。

### O10 · P2：缺少可回答产品问题的埋点与操作审计

未见统一事件目录、采集入口、用户身份切换处理、去重、留存和访问策略。console.log 不等于行为埋点。数据库业务记录能用于部分结果统计，但看不到全部尝试、失败和转化过程。

**建议**：先做可靠性事件，再做最少的产品行为事件；安全审计独立保存。不要为统计“使用情况”默认开启录屏、DOM 抓取或完整点击内容采集。

## 4. 建议的最小错误追踪链路

```mermaid
flowchart TD
  A[浏览器操作与异常] --> B[客户端脱敏采集]
  A --> C[Route Handler / Server Action]
  C --> D[业务 outcome 与耗时]
  C --> E[内部错误采集与框架异常钩子]
  B --> F[集中诊断存储]
  D --> F
  E --> F
  G[环境 + commit SHA + deployment ID] --> F
  F --> H[错误分组与请求关联]
  H --> I[聚合告警与负责人]
  I --> J[定位修复与回归验证]
```

应先选择一个统一诊断目的地，避免服务端、浏览器和发布信息各自形成孤岛。本报告不指定 SaaS 厂商或套餐；如采用托管平台能力，需要现场验证功能、保留期、权限与费用后再选型。

### 最小事件契约

| 字段 | 用途与边界 |
| --- | --- |
| timestamp、severity、schemaVersion | 稳定解析和按级别过滤 |
| environment、release、deploymentId | 区分 staging/production，定位引入错误的发布 |
| requestId、errorEventId、traceId（已有链路时） | 关联一次请求及异常；不要把所有 ID 混为一个 |
| operation、routeTemplate、runtime | 稳定操作名与路径模板；不采集完整查询参数 |
| outcome、reasonCode、durationMs | 区分成功、预期拒绝、冲突与基础设施失败 |
| errorClass、sanitizedFrames、safeCauseCode | 可诊断但经过清洗；不序列化任意 Error 属性 |
| actorRef、resourceRef、businessEventId（必要时） | 仅在受控诊断数据中按需保存；不作为高基数指标标签 |

对指标仅保留 environment、operation、outcome 等有限标签。用户 ID、具体资源 ID、requestId 和动态 URL 会产生高基数，不应直接作为时序指标维度。

已有脱敏测试应扩展为覆盖所有采集出口的契约测试；任何新增 SDK 的自动 headers、URL、用户信息、breadcrumbs 和请求体采集都要检查。客户端上报入口需要频率/大小限制；遥测上传采用有界等待和重试，不能无限占用请求时长，也不能假设不等待的后台上传一定能在托管运行时完成。

### 项目版本对应的接入位置

已阅读仓库安装的 Next.js 随包文档，而非套用旧版接入方式：

- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation.md`：服务端初始化与 `onRequestError`。该钩子捕获框架发现的错误，不替代已捕获业务失败的显式采集。
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation-client.md`：客户端初始化接入。
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md`：页面及根布局错误边界，生产渲染错误的 digest 关联。digest 可用于框架错误关联，不应代替全部业务错误 ID。

文档示例中的整份 request/headers 不能直接照搬上报，必须服从本项目的脱敏约束。

## 5. 告警最小集合

以下是拟议规则类别，不是已配置规则；具体阈值需用真实流量建立基线，避免低流量博客中“一次失败 = 100%”导致误报。

| 告警 | 触发依据 | 降噪与恢复要求 |
| --- | --- | --- |
| 站点/关键读接口持续不可用 | 独立探测连续失败 | 多次确认，恢复后通知；探测与真实流量互补 |
| 认证或数据库系统性故障 | 安全原因码、失败计数及窗口失败率 | 排除普通密码错误和 token 到期；设置最小样本量或低流量替代规则 |
| 核心保存异常 | Action outcome 为 infrastructure failure | 覆盖非 HTTP 5xx；关联操作和发布版本 |
| 新版本首次高影响异常 | 新错误分组或老错误回归 | 同组聚合、限定通知频次，附负责人和排查链接 |
| 番茄记录长期未同步 | 可观测客户端的队列年龄与终止失败 | 离线时不承诺实时；恢复网络后汇总；按业务事件去重 |
| 慢操作/连接压力 | P95 与连接等待等指标 | 先测量基线，区分单次慢请求和持续退化 |
| 监控链路异常 | 探测心跳或采集失败计数 | 低流量无业务事件不自动视为监控故障；通知链路需独立验证 |

通知至少应包含：环境、操作/错误分组、首次与最近发生时间、次数、版本、关联 ID、排查入口及恢复状态。真实用户数据和请求正文不进入通知。

## 6. 建议埋点：先可靠性，后行为分析

| 事件/指标 | 产生位置 | 口径 |
| --- | --- | --- |
| `operation_completed` | 服务端业务边界 | operation、outcome、耗时；基础设施失败必须覆盖 |
| `client_error_captured` | 浏览器捕获入口 | 类型、页面模板、版本、事件 ID；同一异常去重 |
| `pomodoro_sync_state` | 客户端队列状态转换 | pending/failed/conflict/recovered、积压数量与时长；不上传 payload |
| `blog_published`、`todo_created` | 服务端提交成功后 | 只有数据库提交成功才算业务成功；重试不能重复计数 |
| `pomodoro_record_created` | 服务端首次创建成功后 | already_exists 单独统计为幂等命中，不算第二次完成 |
| `auth_outcome` | 认证边界 | 成功、预期拒绝、系统失败分开；不存邮箱/密码/token |
| `security_audit_event` | 受保护操作边界 | 必要的操作者、操作、对象、结果与时间；独立访问权限与保留策略 |

产品分析允许抽样或最终一致时，需标明数据误差；需要准确统计的业务结果以数据库记录为权威。不能因为遥测上传失败回滚已成功的业务写入。确有不可丢失的审计要求时，再设计事务内审计或可靠投递，而不是把普通 analytics 当作账本。

## 7. 建议交付顺序与验收

1. **日志与错误契约**：修正 severity/序列化；建立脱敏诊断、版本、关联 ID；区分系统失败与预期拒绝。先覆盖认证、Todo 保存和番茄记录。
2. **端到端错误采集**：服务端框架钩子 + 已处理失败 + 浏览器捕获；处理二次异常与重复上报；验证生产 source map/digest 定位。
3. **集中检索与最小告警**：先拿到一条完整的“失败 → 定位 → 通知 → 恢复”运行证据，再拓展看板。
4. **指标与关键埋点**：查询延迟、失败率、同步积压及少量产品成功事件；最后才考虑更广泛的行为分析。

最低验收场景：

- 数据库暂时不可用：HTTP API 和返回 `temporary_failure` 的 Action 都可被发现。
- 番茄唯一键冲突后的查询再次失败：保留正确的领域诊断上下文。
- 浏览器渲染异常、异步异常、本地存储不可用：能远端定位且不上传私人数据。
- JWT 到期、取消请求、正常幂等命中：不触发高严重度系统故障告警。
- 多层捕获同一异常：只形成一个主错误事件，其他日志可关联。
- telemetry 服务故障：业务响应不被阻塞，上传失败有界处理。
- 用人工构造的秘密测试值验证所有出口：日志、追踪、通知和 CI artifact 中均无泄露。
- 告警真实送达并恢复；修复后能够按发布版本确认相同问题不再出现。

## 8. 核验限制

本轮为源码、配置与随包框架文档审查，未修改业务代码、安装监控 SDK 或向外部服务发送数据。没有读取线上日志、实际执行故障注入或验证云端通知，因此本文不声称任何线上告警已生效，也不提供当前事故频率或性能数值。

上一轮评估尝试启动现有 Vitest 时环境报告找不到可执行命令。本轮未重装依赖或重复声称测试通过；新增文档需检查本地链接、行号依据及空白格式。实施阶段还需核验：平台日志保留与检索、source map 权限、现有通知接收人、数据库监控和真实环境标识。
