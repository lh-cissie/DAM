# P5 skill-engine 实施计划

**范围**：GitHub Webhook 代码同步引擎 + Claude API Skill 导出引擎 + business-index.md 自动生成
**依赖**：P2 graph-engine（图遍历 API、AssetRelation 存储、Redis 缓存）
**产出物**：代码注释自动同步到资产节点；business-index.md 持续更新；Skill .md 文件可一键生成；入口A/B 均可用

---

## 技术选型补充

| 用途 | 选型 | 说明 |
|------|------|------|
| GitHub Webhook 验签 | HMAC-SHA256 | X-Hub-Signature-256 标准头 |
| GitHub 文件拉取 | GitHub REST API v3 | GET /repos/{owner}/{repo}/contents/{path}?ref={sha} |
| 注释提炼 LLM | Claude API (claude-sonnet-4-6) | tool_use 模式，结构化 JSON 输出 |
| Skill 渲染 | Freemarker 模板 | .md 模板文件，变量替换 |
| 文件交付 | ZIP 包下载（Web UI）/ 本地写入（CLI）| Web 导出提供 ZIP |

---
## 任务拆分

### Step 1 — GitHub Webhook 接收端点

**目标**：后端接收 GitHub push 事件，验签通过后提取变更 Java 文件列表，异步触发代码扫描

**任务列表**：

1. 配置项（`application-dev.yml`）：

```yaml
dam:
  github:
    webhook-secret: ${GITHUB_WEBHOOK_SECRET}
    token: ${GITHUB_TOKEN}   # Personal Access Token，只需 repo:read 权限
```

2. 新建 `WebhookController`（`src/main/java/com/dam/controller/WebhookController.java`）：

```java
@RestController
@RequestMapping("/api/v1/webhook")
public class WebhookController {

    @PostMapping("/github")
    public ResponseEntity<Void> handlePush(
        @RequestHeader("X-Hub-Signature-256") String signature,
        @RequestHeader("X-GitHub-Event") String event,
        @RequestBody String rawBody
    ) {
        webhookService.verifyAndDispatch(signature, event, rawBody);
        return ResponseEntity.ok().build();  // 立即返回 200，异步处理
    }
}
```

3. `WebhookService.verifyAndDispatch()` 逻辑：
   - HMAC-SHA256 验签（secret 来自配置），验签失败抛 403
   - event != "push" 时直接忽略返回
   - 解析 payload：提取 `repository.full_name`、`after`（commit sha）、`commits[].added + modified`（变更文件路径）
   - 只保留 `.java` 后缀文件；无 Java 变更则直接返回
   - 提交异步任务：`codeSyncExecutor.submit(repoFullName, commitSha, changedJavaFiles)`

4. `AsyncConfig.java` — ThreadPoolTaskExecutor bean：
   - corePoolSize: 2 / maxPoolSize: 5 / queueCapacity: 50
   - 线程名前缀：`code-sync-`

**验收**：用 GitHub Webhook 模拟工具（smee.io / ngrok）发送 push payload → 后端日志打印变更文件列表；验签失败返回 403

---

### Step 2 — GitHub 代码文件拉取与 CodePath 匹配

**目标**：根据变更文件路径，通过 GitHub REST API 拉取文件内容，与 DAM 中注册的 CodePath 节点匹配

**任务列表**：

1. `GitHubApiClient`（`src/main/java/com/dam/service/sync/GitHubApiClient.java`）：

```java
// GET https://api.github.com/repos/{owner}/{repo}/contents/{path}?ref={sha}
// Authorization: Bearer {token}
// 返回 content 字段 Base64 解码
public String fetchFileContent(String repoFullName, String filePath, String commitSha)
```
   - 使用 Spring WebClient（非阻塞）或 RestTemplate
   - 文件超过 1MB 跳过（GitHub API 限制），记录 WARN 日志

2. CodePath 匹配逻辑（`CodeSyncService`）：
   - 查询 PG：`SELECT * FROM code_paths WHERE repo_full_name = ? AND file_path LIKE ?`
   - 匹配到 CodePath 节点 → 继续处理
   - 未匹配 → 跳过（不自动创建，需研发手动在 DAM 中注册 CodePath）
   - 匹配成功后：拉取文件内容，交给 Step 3 注释提炼服务

**验收**：给定 repoFullName + filePath + sha，能正确拉取文件内容并返回；未注册的 CodePath 被跳过并记录日志

---

### Step 3 — Claude API 注释提炼

**目标**：将 Java 文件内容发送给 Claude API，提炼有价值的业务规则注释，分类存储到 API 节点或 Service 节点

**提炼规则**：

| 提取 | 忽略 |
|------|------|
| 业务规则描述 | 废话注释（"获取列表"）|
| 数量/时间/金额限制 | 参数类型说明 |
| 异常及触发条件 | 自动生成注释 |
| 幂等/重试/限流说明 | 日志/调试相关 |
| TODO（已知问题）| |
| @param 中的业务含义 | |

**存储目标**：
- Controller/Facade 对外接口注释 → 存到对应 **API 节点** 的 `technical_constraints` 字段
- Service 内部方法注释 → 归并到所属 **Service 节点** 的 `technical_constraints` 字段

**任务列表**：

1. `CommentExtractionService`（`src/main/java/com/dam/service/sync/CommentExtractionService.java`）

2. Claude API 请求构造（tool_use 模式）：

   System prompt：
```
你是一个代码注释分析器。从给定 Java 文件中提取有业务价值的注释。
忽略废话注释（如"获取列表"）、参数类型说明、自动生成注释、日志相关内容。
提取：业务规则、数量/时间/金额限制、异常触发条件、幂等/重试/限流说明、TODO、@param 中的业务含义。
```

   Tool 定义（`extract_comments`）：
```json
{
  "name": "extract_comments",
  "input_schema": {
    "type": "object",
    "properties": {
      "api_annotations": {
        "type": "array",
        "description": "对外接口方法注释（Controller/Facade层）",
        "items": {
          "type": "object",
          "properties": {
            "method_signature": { "type": "string" },
            "extracted_rules": { "type": "array", "items": { "type": "string" } },
            "todos": { "type": "array", "items": { "type": "string" } }
          }
        }
      },
      "service_annotations": {
        "type": "array",
        "description": "内部 Service 方法注释",
        "items": {
          "type": "object",
          "properties": {
            "method_signature": { "type": "string" },
            "extracted_rules": { "type": "array", "items": { "type": "string" } },
            "todos": { "type": "array", "items": { "type": "string" } }
          }
        }
      }
    }
  }
}
```

3. API 节点更新逻辑：
   - 解析 `method_signature`，从注释中提取 `@RequestMapping`/`@GetMapping` 等，匹配 DAM 中的 API 节点（按 HTTP method + path）
   - 找到 API 节点 → UPSERT `technical_constraints` 字段（追加，加时间戳前缀）
   - 未找到 API 节点 → 归并到所属 Service 节点的 `technical_constraints`

4. 新增同步日志表：

```sql
CREATE TABLE code_sync_logs (
  id            BIGSERIAL PRIMARY KEY,
  repo          VARCHAR(200) NOT NULL,
  commit_sha    VARCHAR(40)  NOT NULL,
  file_path     VARCHAR(500) NOT NULL,
  status        VARCHAR(20)  NOT NULL,  -- SUCCESS / SKIPPED / FAILED
  matched_node  VARCHAR(100),            -- e.g. SERVICE_12
  error_msg     TEXT,
  created_at    TIMESTAMP NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ON code_sync_logs(commit_sha, file_path);  -- 幂等
```

**验收**：提交含业务注释的 Java 文件 → Service 节点 technical_constraints 字段更新；Controller 文件 @RequestMapping 方法注释同步到对应 API 节点

---
### Step 4 — business-index.md 自动生成

**目标**：维护全局轻量索引文件（< 500 行），资产变更时自动触发重新生成，供入口A（Claude Code 直接描述）使用

**索引格式设计**：

```markdown
# Business Index — {projectName}
> 自动生成于 {timestamp}，请勿手动编辑

## 产品视角

### 产品线
- **电商平台** [ProductLine:1] — 包含商户系统、买家端、运营后台

### 功能模块
- **可接单时间设置** [Feature:10] — 灵工配置每天哪些时段可接单；tags: 灵工、排班、时间段
- **精细化派单** [Feature:11] — 系统按规则自动匹配灵工派单；tags: 派单、算法、订单域

## 研发视角

### 服务
- **order-facade** [Service:1] — 订单域前端网关，聚合各子服务；tags: 订单、facade、RPC
- **outsource-attendance** [Service:2] — 外包人员打卡与排班管理；tags: 排班、灵工、出勤

### 接口（摘要）
- POST /api/v1/partial-side/settings [API:31] — 保存灵工可接单时间段配置
- GET /api/v1/partial-side/settings [API:32] — 查询灵工可接单时间段

### 数据表
- **attendance_partial_side_with_settings** [Table:5] — 灵工排班主配置表；关联 Service:2
```

**任务列表**：

1. `BusinessIndexService`（`src/main/java/com/dam/service/skill/BusinessIndexService.java`）：
   - `generateIndex()`：查询所有 ProductLine、Application、Feature、Domain、Service、API（只取 id/name/summary/tags 字段），按格式拼接 .md 文本
   - API 只输出 summary（不含完整入参/出参，保持轻量）
   - Table、CodePath、TechDoc 只在 summary 中简短提及，不展开
   - 文件总行数超过 500 时告警日志

2. 触发时机（Spring 事件监听）：
   - 任意资产节点的 name/summary/tags 被更新时，发布 `AssetUpdatedEvent`，监听后异步调用 `generateIndex()`
   - 关联关系新增/删除时，同样触发
   - 防抖：5 秒内的多次触发合并为一次执行（`ScheduledExecutorService` + 标志位）

3. 存储策略：
   - 索引文本存入 PG 的 `project_configs` 表（key = `business_index_md`，value = 内容）
   - 首次启动时若配置项为空，自动触发全量生成

4. 新增接口：

```
GET  /api/v1/skill/business-index          — 下载 business-index.md（Content-Disposition: attachment）
POST /api/v1/skill/business-index/refresh  — 手动触发重新生成（cooldown 10 秒）
```

**验收**：新增一个 Feature 节点 → 5秒内 business-index.md 内容自动更新；/api/v1/skill/business-index 接口可下载最新文件

---

### Step 5 — Skill 导出引擎核心（图遍历 + 渲染）

**目标**：以 Feature 节点为入口，按三层遍历策略收集资产，渲染 5 层 Skill .md 文件

**遍历策略**：

| 层级 | 内容 | 展开程度 |
|------|------|---------|
| 第1层 | 自己的 PRD（Requirement）、调用的 API、Page | 全量 |
| 第2层 | API 对应的 Table、所属 Service、TechDoc、CodePath | 全量 |
| 第3层 | DEPENDS_ON 的其他 Feature | 只给摘要 + 关键约束 + 加载指引 |
| 截断 | 依赖的依赖（B 依赖的 C）| 不加载，防止递归爆炸 |

**5 层 Skill 文件结构**：

| 层 | 内容 | 来源 |
|----|------|------|
| 业务背景 | PRD摘要 + 功能描述 | Requirement + Feature 节点 |
| 接口定义 | 路径/方法/入参/出参 | API 节点 |
| 技术约束 | 幂等/限流/异常规则 | 代码注释自动提炼（Step 3）|
| 已知问题 | TODO注释 + 手动记录 | code_sync_logs.todos + TechDoc |
| 代码路径 | 源文件路径列表 | CodePath 节点 |

**任务列表**：

1. `SkillTraversalService`（`src/main/java/com/dam/service/skill/SkillTraversalService.java`）：

```java
public SkillContext buildContext(Long featureId) {
    // 第1层
    Feature feature        = assetRepo.findFeature(featureId);
    List<Requirement> reqs = graphService.getLinkedRequirements(featureId); // DEFINES 边（反向）
    List<Api> apis         = graphService.getLinkedApis(featureId);          // CALLS 边
    List<Page> pages       = graphService.getLinkedPages(featureId);         // CALLS 边（反向）

    // 第2层
    List<DbTable>  tables   = graphService.getTablesForApis(apis);           // READS/WRITES 边
    List<Service>  services = graphService.getServicesForApis(apis);         // API 所属 Service
    List<TechDoc>  techDocs = graphService.getTechDocsForServices(services); // DESCRIBES 边
    List<CodePath> paths    = graphService.getCodePaths(services);           // MAPPED_TO 边

    // 第3层（只摘要）
    List<FeatureSummary> deps = graphService.getDependencies(featureId);     // DEPENDS_ON 边

    return new SkillContext(feature, reqs, apis, pages, tables, services, techDocs, paths, deps);
}
```

2. Freemarker 模板（`src/main/resources/templates/skill/feature-skill.md.ftl`）：

```
---
feature: ${feature.name}
generated: ${.now?datetime}
---

# ${feature.name}

## 业务背景

${feature.description}

<#list requirements as req>
**PRD**: ${req.title}
${req.summary}
</#list>

## 接口定义

<#list apis as api>
### ${api.method} ${api.path}
**说明**: ${api.description}
**入参**: ${api.requestSchema?default("无")}
**出参**: ${api.responseSchema?default("无")}
</#list>

## 技术约束

<#list services as svc>
**${svc.name}**:
${svc.technicalConstraints?default("暂无")}
</#list>

## 已知问题

<#list techDocs as doc>
${doc.content}
</#list>

## 代码路径

<#list codePaths as cp>
- ${cp.repoFullName}/${cp.filePath}
</#list>

<#if dependencies?has_content>
## 跨功能依赖

<#list dependencies as dep>
⚠️ 依赖功能：${dep.name}
  → 功能说明：${dep.description}
  → 关键规则：${dep.keyConstraints}
  → 如需完整上下文：加载 /skills/${dep.skillFileName}
</#list>
</#if>
```

3. `SkillRenderService`：接收 `SkillContext` → Freemarker 渲染 → 返回 String（.md 文本）

4. `SkillExportService`：协调 `SkillTraversalService` + `SkillRenderService`，生成最终 .md 内容

**验收**：调用接口生成「可接单时间设置」Feature 的 Skill 文件 → .md 包含 5 层内容；DEPENDS_ON 的 Feature 只输出摘要格式

---
### Step 6 — Skill 导出 API 与入口B（AI 节点匹配）

**目标**：提供完整的 Skill 导出 REST API；实现入口B 的 AI 辅助节点匹配功能（支持纯文字 + 截图 Vision）

**任务列表**：

1. `SkillExportController` 接口：

```
# 单功能导出
GET  /api/v1/skill/export/{featureId}/preview   — 返回图遍历结果清单（含 included 标志，供前端勾选）
POST /api/v1/skill/export/{featureId}/generate  — 生成并返回 .md 文件下载
POST /api/v1/skill/export/batch                 — 批量生成多个 Feature，打包 ZIP 下载

# AI 辅助匹配（入口B）
POST /api/v1/skill/match                        — 描述文本 / 截图 → 返回匹配节点列表+置信度
```

2. 预览接口响应格式（`/preview`）：

```json
{
  "feature": { "id": 10, "name": "可接单时间设置" },
  "layer1": {
    "requirements": [{ "id": 5, "title": "灵工排班PRD", "included": true }],
    "apis": [{ "id": 31, "path": "POST /api/v1/partial-side/settings", "included": true }],
    "pages": []
  },
  "layer2": {
    "tables": [{ "id": 8, "name": "attendance_partial_side_with_settings", "included": true }],
    "services": [{ "id": 2, "name": "outsource-attendance", "included": true }],
    "techDocs": [],
    "codePaths": [{ "id": 15, "path": "outsource-attendance/src/.../PartialSideService.java", "included": true }]
  },
  "layer3": {
    "dependencies": [{ "id": 11, "name": "精细化派单", "included": true }]
  }
}
```
   - POST /generate 时传入用户调整后的 included 状态（可勾选/取消任意节点）

3. AI 匹配接口（`POST /api/v1/skill/match`）：

   请求体：
```json
{
  "text": "用户描述的需求文字（可选）",
  "imageBase64": "截图 Base64（可选，Vision）"
}
```

   处理逻辑：
   - 从 PG 读取最新 business-index.md 内容
   - 构造 Claude API 请求：system prompt = business-index.md 全文
   - User message = 用户输入（含截图时用 vision 格式拼接）
   - Tool 定义（`match_assets`）：

```json
{
  "name": "match_assets",
  "input_schema": {
    "type": "object",
    "properties": {
      "matched_nodes": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "entity_type": { "type": "string" },
            "entity_id":   { "type": "integer" },
            "entity_name": { "type": "string" },
            "confidence":  { "type": "number", "description": "0-1" },
            "reason":      { "type": "string" }
          }
        }
      },
      "suggested_entry_feature_id": {
        "type": "integer",
        "description": "建议的主 Feature 入口节点 ID"
      }
    }
  }
}
```
   - 只返回 confidence >= 0.6 的节点

4. 前端页面（`src/pages/SkillExport/`，P3 四栏布局中的 📤Skill导出 节点）：
   - `MatchInputPanel`：文字输入框 + 图片上传（拖拽/粘贴）
   - `MatchResultPanel`：AI 返回节点列表，显示置信度，可勾选/取消，支持手动追加搜索
   - `PreviewPanel`：图遍历结果清单（三层），逐项勾选
   - `GenerateButton`：调用 /generate 或 /batch，触发 .md 文件下载

5. 生成接口返回头：
   `Content-Type: text/markdown`
   `Content-Disposition: attachment; filename={featureName}-skill.md`

**验收**：粘贴需求文字「灵工配置可接单时间」→ AI 返回「Feature:10 可接单时间设置（置信度0.92）」→ 预览清单展示三层节点 → 点击生成 → 下载 .md 文件包含 5 层内容

---

### Step 7 — 入口A 配套与 CLAUDE.md 模板

**目标**：支持入口A（Claude Code 内直接描述）的完整体验；提供项目配置模板

**任务列表**：

1. CLAUDE.md 模板内容（通过接口下载，供用户复制到目标项目）：

```markdown
# Project Context

## Business Index（自动加载）
@.claude/skills/business-index.md

## 使用说明
描述你的开发需求，Claude 会自动从 business-index.md 中匹配相关功能模块，
并按需加载对应的详细 skill 文件（如 .claude/skills/partial-side.md）。

## Skill 文件加载指引
- 需要某功能的完整上下文时，直接 Read .claude/skills/{feature-name}.md
- 详细 skill 文件由 DAM 系统自动生成，不要手动编辑
```

2. 新增接口：

```
GET /api/v1/skill/claude-md-template   — 下载 CLAUDE.md 模板文件
```

3. business-index 更新频率优化：
   - 高频批量导入场景（如一次导入 50 个 API）：防抖窗口延长至 30 秒
   - 手动刷新接口加 cooldown 10 秒（Redis key 存标志位，防止重复点击）

4. 系统初始化检查（`ApplicationRunner`）：
   - 启动时若 `business_index_md` 配置项为空，自动触发全量生成
   - 记录生成时间到 `project_configs`（key = `business_index_last_generated`）

**验收**：在目标项目中放置 CLAUDE.md 引用 business-index.md → 启动 Claude Code → Claude 能识别「可接单时间设置」并关联到对应 skill 文件

---

## 技术注意事项

1. **Webhook 幂等**：`code_sync_logs` 表中 `(commit_sha, file_path)` 唯一索引，同一文件不重复处理
2. **Claude API 费用控制**：文件内注释字符数 < 200 时跳过提炼（废话注释文件）；记录每次 API 调用的 input/output token 数到日志
3. **GitHub Token 权限**：只需 `repo:read`，不要使用宽权限 Token；Token 存环境变量，不提交代码
4. **business-index 大小控制**：API 摘要截断至 60 字；节点总数超过 500 个时只保留有 summary 的节点；超过 500 行时打 WARN 日志
5. **Freemarker null 安全**：所有字段使用 `?default("")` 或 `?has_content` 判断，避免空指针导致渲染失败
6. **skill 文件不内嵌代码**：CodePath 层只写文件路径，不复制代码内容（防止过时），Claude 按需 Read 源文件
7. **并发安全**：business-index 生成任务用单线程队列（`SingleThreadScheduledExecutor`），避免多个触发同时写文件

---

## 交付检查清单

完成 P5 时，以下全部为 ✓ 状态：

- [ ] GitHub Webhook 端点接收 push 事件，HMAC-SHA256 验签通过
- [ ] 变更 .java 文件通过 GitHub REST API 正确拉取，与 CodePath 节点匹配
- [ ] Claude API 注释提炼：Controller 注释 → API 节点 technical_constraints；Service 注释 → Service 节点 technical_constraints
- [ ] `code_sync_logs` 记录每次同步的文件状态（SUCCESS / SKIPPED / FAILED）
- [ ] 同一 commit+file 重复 push 不重复处理（幂等）
- [ ] business-index.md 资产变更后 5 秒内自动更新
- [ ] `GET /api/v1/skill/business-index` 可下载最新索引文件
- [ ] 系统启动时若无 business-index 自动全量生成
- [ ] `/preview` 接口返回三层节点清单，各节点 `included` 可配置
- [ ] `/generate` 接口输出 5 层 Skill .md 文件，格式符合 Freemarker 模板
- [ ] 第3层 DEPENDS_ON Feature 以摘要格式输出（含 keyConstraints + 加载指引）
- [ ] AI 匹配接口（/match）支持纯文字 + 截图混合输入，confidence < 0.6 的节点被过滤
- [ ] 批量导出（/batch）生成 ZIP 包正常下载
- [ ] `GET /api/v1/skill/claude-md-template` 可下载 CLAUDE.md 模板

---

## 下一步

P5 完成后，五个计划全部交付：
- P1 `backend-core` — Spring Boot 骨架 + PostgreSQL 实体 + 基础 CRUD API + 飞书 SSO + 权限模型
- P2 `graph-engine` — Neo4j 接入 + 关联关系 API + 图遍历服务 + Redis 缓存
- P3 `frontend-core` — React 骨架 + 四栏布局 + 目录树 + 详情页 + 批量导入向导
- P4 `graph-view` — 全局图谱视图 + 过滤面板 + 高亮 + 记忆功能
- P5 `skill-engine` — GitHub Webhook 代码同步 + Claude API Skill 导出引擎（本计划）

系统进入**集成测试阶段**：端到端验证「代码 push → 注释自动同步 → 资产更新 → Skill 文件重新生成 → Claude Code 加载上下文 → 开始编程」完整链路