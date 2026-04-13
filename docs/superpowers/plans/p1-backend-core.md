# P1 backend-core 实施计划

**范围**：Spring Boot 骨架 + PostgreSQL 实体 + 基础 CRUD API + 飞书 SSO + 权限模型  
**依赖**：无（P2、P3 均依赖本计划完成）  
**产出物**：可运行的后端服务，所有 10 种实体 CRUD 可调用，飞书登录可用，权限校验生效

---

## 任务拆分

### Step 1 — 项目骨架

**目标**：初始化 Spring Boot 项目，建立目录结构、多环境配置、本地 Docker Compose

**任务列表**：

1. 用 Spring Initializr 创建项目
   - Group: `com.dam`，Artifact: `dam-server`
   - Java 17，Maven
   - 依赖：Spring Web、Spring Data JPA、Spring Security、Spring Data Redis、Validation、Lombok、MapStruct

2. 建立标准分层目录：
   ```
   src/main/java/com/dam/
   ├── config/          # Spring 配置类
   ├── controller/      # REST 控制器
   ├── service/         # 业务逻辑
   ├── repository/      # JPA Repository
   ├── entity/          # JPA 实体
   ├── dto/             # 请求/响应 DTO
   ├── mapper/          # MapStruct 映射
   ├── security/        # 认证/授权
   ├── exception/       # 全局异常处理
   └── common/          # 枚举、常量、工具类
   ```

3. 多环境配置文件：
   - `application.yml`：公共配置
   - `application-dev.yml`：本地开发（使用 Docker Compose 地址）
   - `application-prod.yml`：生产（占位，不填真实密码）

4. `docker-compose.yml`（本地开发用）：
   ```yaml
   services:
     postgres:
       image: postgres:16
       ports: ["5432:5432"]
       environment:
         POSTGRES_DB: dam
         POSTGRES_USER: dam
         POSTGRES_PASSWORD: dam
     redis:
       image: redis:7
       ports: ["6379:6379"]
   ```

5. `GlobalExceptionHandler`：统一响应格式 `{ code, message, data }`，处理 `MethodArgumentNotValidException`、业务异常、`AccessDeniedException`

**验收**：`mvn spring-boot:run -Dspring.profiles.active=dev` 启动成功，`GET /actuator/health` 返回 `UP`

---

### Step 2 — PostgreSQL 数据库 Schema

**目标**：建立所有实体表、权限表、通用字段

**表清单**：

#### 2.1 通用字段约定

所有业务表包含：
```sql
id          BIGSERIAL PRIMARY KEY,
created_by  BIGINT,        -- 创建人 user_id
updated_by  BIGINT,        -- 最后修改人
created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
is_deleted  BOOLEAN NOT NULL DEFAULT FALSE
```

#### 2.2 用户与权限表

```sql
-- 用户表
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    feishu_user_id  VARCHAR(64) NOT NULL UNIQUE,  -- 飞书 open_id
    name            VARCHAR(64) NOT NULL,
    email           VARCHAR(128),
    avatar_url      VARCHAR(512),
    system_role     VARCHAR(32) NOT NULL DEFAULT 'VISITOR',  -- VISITOR | SYSTEM_ADMIN
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 业务组表
CREATE TABLE business_groups (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(64) NOT NULL,
    description TEXT,
    created_by  BIGINT NOT NULL REFERENCES users(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN NOT NULL DEFAULT FALSE
);

-- 组成员表
CREATE TABLE group_members (
    id          BIGSERIAL PRIMARY KEY,
    group_id    BIGINT NOT NULL REFERENCES business_groups(id),
    user_id     BIGINT NOT NULL REFERENCES users(id),
    group_role  VARCHAR(32) NOT NULL DEFAULT 'COLLABORATOR',  -- MAINTAINER | COLLABORATOR
    invited_by  BIGINT REFERENCES users(id),
    joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (group_id, user_id)
);
```

#### 2.3 资产实体表（10 种）

```sql
-- 产品线
CREATE TABLE product_lines (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(128) NOT NULL,
    description TEXT,
    group_id    BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 应用
CREATE TABLE applications (
    id              BIGSERIAL PRIMARY KEY,
    product_line_id BIGINT REFERENCES product_lines(id),
    name            VARCHAR(128) NOT NULL,
    description     TEXT,
    app_type        VARCHAR(32),  -- WEB | MOBILE | MINI_PROGRAM | API
    group_id        BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 功能模块
CREATE TABLE features (
    id              BIGSERIAL PRIMARY KEY,
    application_id  BIGINT REFERENCES applications(id),
    name            VARCHAR(128) NOT NULL,
    description     TEXT,
    group_id        BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 页面
CREATE TABLE pages (
    id              BIGSERIAL PRIMARY KEY,
    application_id  BIGINT REFERENCES applications(id),
    name            VARCHAR(128) NOT NULL,
    route_path      VARCHAR(256),
    description     TEXT,
    group_id        BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 需求文档
CREATE TABLE requirements (
    id          BIGSERIAL PRIMARY KEY,
    feature_id  BIGINT REFERENCES features(id),
    title       VARCHAR(256) NOT NULL,
    content     TEXT,
    source_url  VARCHAR(512),  -- 飞书/Confluence 链接
    group_id    BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 业务域
CREATE TABLE domains (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(128) NOT NULL,
    description TEXT,
    group_id    BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 服务
CREATE TABLE services (
    id                  BIGSERIAL PRIMARY KEY,
    domain_id           BIGINT REFERENCES domains(id),
    name                VARCHAR(128) NOT NULL,
    description         TEXT,
    repo_url            VARCHAR(512),
    tech_constraints    TEXT,   -- 自动提炼的技术约束（JSON or Markdown）
    impl_notes          TEXT,   -- 手工维护的实现笔记（Markdown）
    group_id            BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 接口
CREATE TABLE apis (
    id              BIGSERIAL PRIMARY KEY,
    service_id      BIGINT REFERENCES services(id),
    http_method     VARCHAR(16) NOT NULL,  -- GET | POST | PUT | DELETE | PATCH
    path            VARCHAR(512) NOT NULL,
    name            VARCHAR(128),
    description     TEXT,
    request_schema  JSONB,   -- 入参 JSON Schema
    response_schema JSONB,   -- 出参 JSON Schema
    tech_constraints TEXT,   -- 从代码注释提炼
    group_id        BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 数据表
CREATE TABLE db_tables (
    id          BIGSERIAL PRIMARY KEY,
    service_id  BIGINT REFERENCES services(id),
    name        VARCHAR(128) NOT NULL,  -- 表名
    description TEXT,
    ddl         TEXT,        -- 建表 SQL
    group_id    BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 技术文档
CREATE TABLE tech_docs (
    id          BIGSERIAL PRIMARY KEY,
    title       VARCHAR(256) NOT NULL,
    content     TEXT,
    doc_type    VARCHAR(32),  -- ARCH | API_SPEC | RUNBOOK | OTHER
    group_id    BIGINT REFERENCES business_groups(id),
    <通用字段>
);

-- 代码路径
CREATE TABLE code_paths (
    id          BIGSERIAL PRIMARY KEY,
    service_id  BIGINT REFERENCES services(id),
    repo_name   VARCHAR(128) NOT NULL,
    file_path   VARCHAR(512) NOT NULL,
    description TEXT,
    group_id    BIGINT REFERENCES business_groups(id),
    <通用字段>
);
```

#### 2.4 关联关系表（10 种边，存 PostgreSQL，P2 同步到 Neo4j）

```sql
-- 通用关联表（存所有边）
CREATE TABLE asset_relations (
    id              BIGSERIAL PRIMARY KEY,
    source_type     VARCHAR(32) NOT NULL,   -- 枚举: FEATURE | PAGE | API | SERVICE 等
    source_id       BIGINT NOT NULL,
    relation_type   VARCHAR(32) NOT NULL,   -- CALLS | DEPENDS_ON | READS | WRITES | OWNS | MAPPED_TO | DEFINES | DESCRIBES
    target_type     VARCHAR(32) NOT NULL,
    target_id       BIGINT NOT NULL,
    note            TEXT,                   -- DEPENDS_ON 可附原因备注
    created_by      BIGINT REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (source_type, source_id, relation_type, target_type, target_id)
);
CREATE INDEX idx_asset_relations_source ON asset_relations(source_type, source_id);
CREATE INDEX idx_asset_relations_target ON asset_relations(target_type, target_id);
```

**验收**：`mvn flyway:migrate` 所有迁移成功，表结构符合设计

---

### Step 3 — JPA 实体与 Repository

**目标**：为每张表建 JPA `@Entity` 和 `JpaRepository`

**实现要点**：

1. 抽取 `BaseEntity` 抽象类：含 `id`、`createdBy`、`updatedBy`、`createdAt`、`updatedAt`、`isDeleted`
2. 用 `@MappedSuperclass` + `@EntityListeners(AuditingEntityListener.class)` 自动填充审计字段
3. 所有 Repository 继承 `JpaRepository<T, Long>`，软删除通过 `@Where(clause = "is_deleted = false")` 实现
4. `AssetRelation` 的 source/target 使用 `@Enumerated(EnumType.STRING)` 存枚举

**文件清单**：
```
entity/
  BaseEntity.java
  User.java, BusinessGroup.java, GroupMember.java
  ProductLine.java, Application.java, Feature.java, Page.java, Requirement.java
  Domain.java, Service.java, Api.java, DbTable.java, TechDoc.java, CodePath.java
  AssetRelation.java
  enums/EntityType.java, RelationType.java, SystemRole.java, GroupRole.java

repository/
  UserRepository.java, BusinessGroupRepository.java, GroupMemberRepository.java
  ProductLineRepository.java, ApplicationRepository.java, FeatureRepository.java
  PageRepository.java, RequirementRepository.java, DomainRepository.java
  ServiceRepository.java, ApiRepository.java, DbTableRepository.java
  TechDocRepository.java, CodePathRepository.java, AssetRelationRepository.java
```

**验收**：单元测试验证 `@DataJpaTest` 下基本 CRUD 可通过

---

### Step 4 — 飞书 OAuth SSO

**目标**：实现飞书 OAuth 2.0 登录，颁发 JWT，集成到 Spring Security

**飞书 OAuth 流程**：
```
前端 → 重定向到飞书授权页
飞书 → 回调带 code 到后端 /auth/feishu/callback
后端 → 用 code 换 access_token（飞书接口）
后端 → 用 access_token 获取用户信息（feishu_user_id、name、avatar）
后端 → 查或创建本地 User 记录
后端 → 颁发 JWT（含 userId、systemRole）
后端 → 返回 JWT 给前端
```

**任务列表**：

1. `application.yml` 中添加飞书配置占位：
   ```yaml
   feishu:
     app-id: ${FEISHU_APP_ID}
     app-secret: ${FEISHU_APP_SECRET}
     redirect-uri: ${FEISHU_REDIRECT_URI}
   ```

2. `FeishuOAuthClient`：封装飞书接口调用
   - `exchangeCodeForToken(code)` → 调飞书 `/open-apis/authen/v1/access_token`
   - `getUserInfo(accessToken)` → 调飞书 `/open-apis/authen/v1/user_info`

3. `JwtTokenProvider`：
   - 生成 JWT（payload: `userId`, `systemRole`, `exp`），密钥从环境变量读取
   - 验证 JWT，提取用户信息

4. `AuthController`：
   - `GET /auth/feishu/login` → 返回飞书授权页 URL
   - `GET /auth/feishu/callback?code=xxx` → 完成登录，返回 `{ token, user }`
   - `GET /auth/me` → 返回当前用户信息（需 JWT）

5. Spring Security 配置：
   - 放行：`/auth/**`、`/actuator/health`
   - 其余所有路径需 JWT 认证
   - `JwtAuthenticationFilter`：从 `Authorization: Bearer <token>` 提取并验证 JWT，注入 `SecurityContext`

**验收**：Postman 完整走通飞书登录流程，拿到 JWT，`GET /auth/me` 返回用户信息

---

### Step 5 — 权限模型

**目标**：实现权限校验逻辑，按设计保护所有写操作

**权限规则（来自设计文档）**：

| 操作 | 要求 |
|------|------|
| 查看任何资产 | 已登录即可 |
| 创建/编辑/删除资产 | 归属对应 business_group，且 group_role 为 MAINTAINER 或 COLLABORATOR |
| 删除资产 | 需 MAINTAINER |
| 管理用户/组 | SYSTEM_ADMIN |

**任务列表**：

1. `PermissionService`：
   - `canView(userId, entityType, entityId)` → 已登录即 true
   - `canEdit(userId, entityType, entityId)` → 查 group_members，role 为 MAINTAINER 或 COLLABORATOR
   - `canDelete(userId, entityType, entityId)` → 查 group_members，role 为 MAINTAINER
   - `isAdmin(userId)` → `user.systemRole == SYSTEM_ADMIN`

2. 自定义注解 `@RequireEdit` / `@RequireDelete` + AOP 拦截器，自动提取参数中的 `entityType + entityId` 执行检查，无权限抛 `AccessDeniedException`

3. 用户管理 API（SYSTEM_ADMIN only）：
   - `GET /admin/users` — 列表
   - `PATCH /admin/users/{id}/role` — 设置 systemRole

4. 业务组管理 API：
   - `POST /groups` — 创建组（任意已登录用户可创建，创建者自动成为 MAINTAINER）
   - `GET /groups` — 列出所有组
   - `POST /groups/{id}/members` — 邀请成员（需 MAINTAINER）
   - `DELETE /groups/{id}/members/{userId}` — 移除成员（需 MAINTAINER）
   - `PATCH /groups/{id}/members/{userId}/role` — 调整角色（需 MAINTAINER）

**验收**：
- VISITOR 调编辑接口 → 403
- COLLABORATOR 删除 → 403
- MAINTAINER 删除 → 200
- SYSTEM_ADMIN 管理用户 → 200

---

### Step 6 — 10 种实体 CRUD API

**目标**：为所有资产实体提供标准 CRUD REST API

**统一 API 规范**：

```
GET    /api/v1/{entity}               列表（支持分页 ?page=0&size=20，支持关键词搜索 ?q=xxx）
POST   /api/v1/{entity}               创建
GET    /api/v1/{entity}/{id}          详情
PUT    /api/v1/{entity}/{id}          全量更新（需登录+权限）
PATCH  /api/v1/{entity}/{id}          部分更新（需登录+权限）
DELETE /api/v1/{entity}/{id}          软删除（需登录+MAINTAINER）
```

实体路径映射：

| 实体 | 路径前缀 |
|------|---------|
| ProductLine | `/api/v1/product-lines` |
| Application | `/api/v1/applications` |
| Feature | `/api/v1/features` |
| Page | `/api/v1/pages` |
| Requirement | `/api/v1/requirements` |
| Domain | `/api/v1/domains` |
| Service | `/api/v1/services` |
| Api | `/api/v1/apis` |
| DbTable | `/api/v1/db-tables` |
| TechDoc | `/api/v1/tech-docs` |
| CodePath | `/api/v1/code-paths` |

**关联关系 API**：

```
GET    /api/v1/relations?sourceType=FEATURE&sourceId=123        查询某节点的出边
GET    /api/v1/relations?targetType=API&targetId=456            查询某节点的入边
POST   /api/v1/relations                                         创建关联（需登录+权限）
DELETE /api/v1/relations/{id}                                   删除关联（需 MAINTAINER）
```

**批量导入 API**（为 P3 前端做准备，P1 实现后端部分）：

```
POST /api/v1/apis/import/swagger    Body: Swagger JSON，返回解析预览（不立即保存）
POST /api/v1/apis/import/swagger/confirm  Body: 预览结果（含 feature 分配），执行保存
POST /api/v1/db-tables/import/ddl   Body: DDL SQL，解析并创建
```

**实现要点**：
- 每个实体建 `XxxController`、`XxxService`、`XxxServiceImpl`，DTO 与 Entity 分离，用 MapStruct 转换
- 列表接口用 `Pageable` 分页，支持按 `name` 模糊搜索（`ILIKE`）
- 创建时自动填充 `createdBy = currentUserId`，记录所属 `groupId`

**验收**：所有 11 类 CRUD 接口（10 实体 + 关联关系）通过 Postman/Swagger UI 验证

---

### Step 7 — 全局搜索 API

**目标**：提供跨实体关键词搜索，为 Skill 导出引擎的 business-index 做基础

**任务列表**：

1. `GET /api/v1/search?q=xxx&type=ALL` — 搜索所有实体，返回：
   ```json
   {
     "results": [
       { "entityType": "FEATURE", "id": 1, "name": "用户注册", "description": "...", "parentName": "客户APP" },
       { "entityType": "API", "id": 5, "name": "POST /api/v1/users/register", "serviceName": "user-service" }
     ]
   }
   ```
   用 PostgreSQL `ILIKE` 实现，对 name + description 字段搜索

2. `GET /api/v1/business-index` — 返回所有资产的轻量摘要（供 Skill 导出引擎生成 business-index.md），格式：
   ```json
   {
     "features": [{ "id": 1, "name": "用户注册", "tags": ["用户", "注册"], "summary": "...", "appName": "客户APP" }],
     "services": [...],
     "apis": [...],
     ...
   }
   ```

**验收**：搜索"支付"返回所有包含"支付"的跨类型资产

---

### Step 8 — 操作日志

**目标**：记录所有写操作，供 SYSTEM_ADMIN 查看

**任务列表**：

1. `operation_logs` 表：
   ```sql
   CREATE TABLE operation_logs (
       id          BIGSERIAL PRIMARY KEY,
       user_id     BIGINT NOT NULL,
       action      VARCHAR(32) NOT NULL,  -- CREATE | UPDATE | DELETE | IMPORT
       entity_type VARCHAR(32) NOT NULL,
       entity_id   BIGINT,
       entity_name VARCHAR(256),
       detail      JSONB,                 -- 变更前后快照
       created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   );
   ```

2. `@LogOperation` 注解 + AOP：在所有 Service 写方法上自动记录，异步写入（`@Async`）不影响主流程

3. `GET /admin/operation-logs` — SYSTEM_ADMIN 查看，支持按用户、时间范围、实体类型过滤

**验收**：创建一个 Feature 后，`/admin/operation-logs` 可查到对应日志

---

## 技术注意事项

1. **Flyway 管理 DDL**：所有表结构变更通过 Flyway migration 脚本管理，命名为 `V{n}__{description}.sql`，不直接改 JPA `ddl-auto`
2. **软删除一致性**：所有查询通过 `@Where(clause = "is_deleted = false")` 过滤，删除只设 `is_deleted = true`
3. **飞书密钥**：`FEISHU_APP_ID`、`FEISHU_APP_SECRET`、`JWT_SECRET` 从环境变量读取，不进代码仓库
4. **测试覆盖**：每个 Service 方法写单元测试（`@ExtendWith(MockitoExtension.class)`），权限逻辑写集成测试（`@SpringBootTest`）
5. **Swagger 文档**：集成 SpringDoc OpenAPI，`/swagger-ui.html` 可访问，方便 P3 前端联调

---

## 交付检查清单

完成 P1 时，以下全部为 ✓ 状态：

- [ ] `mvn spring-boot:run` 本地启动无报错
- [ ] Flyway 全部迁移通过，所有表存在
- [ ] `/actuator/health` 返回 UP
- [ ] 飞书 OAuth 登录完整流程可用
- [ ] `GET /auth/me` 返回当前用户（带 JWT）
- [ ] 10 种实体 CRUD 接口全部可用（Swagger UI 验证）
- [ ] 关联关系 CRUD 接口可用
- [ ] 权限校验：无权限操作返回 403
- [ ] SYSTEM_ADMIN 管理接口可用
- [ ] 全局搜索返回跨实体结果
- [ ] 操作日志可查
- [ ] `mvn test` 核心业务单元测试通过

---

## 下一步（P2 graph-engine）

P1 完成后，P2 接入 Neo4j，将 `asset_relations` 表的数据同步到图数据库，实现多跳图遍历查询。P2 依赖 P1 的 `AssetRelation` 模型和关联关系 API。
