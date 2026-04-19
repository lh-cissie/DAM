# DAM 资产关系重设计

**日期**：2026-04-16  
**状态**：已审批，待实现  
**背景**：现有系统产品侧与研发侧缺少中间层级、关联展示平铺不清晰、跨侧关系难以理解，本次重设计解决以上问题。

---

## 1. 目标

- 产品侧补全"大功能(FeatureGroup)"层级，支持文档/技术实现挂载
- 研发侧补全服务级"技术实现(TechDoc)"，支持 Swagger/Apifox 批量导入接口
- 关联关系改为 Seata 式链路树展示，每节点显示上下文（所属服务、操作的表等）
- Feature 与 Feature 之间支持有向依赖关系（DEPENDS_ON），双向可见
- Skill 导出支持选择内容项 + 依赖树深度
- 所有创建/关联操作在当前页内联完成，不跳转

---

## 2. 数据模型

### 2.1 新增实体

#### `feature_groups`（大功能）
```sql
id               BIGINT PK
name             VARCHAR(100) NOT NULL
description      TEXT
application_id   BIGINT FK -> applications(id)
is_deleted       BOOLEAN DEFAULT false
created_at       TIMESTAMP
updated_at       TIMESTAMP
```

#### `tech_docs`（技术实现，替代原 TechNote + TechSolution）
```sql
id               BIGINT PK
title            VARCHAR(200)
doc_url          VARCHAR(500)   -- 外部文档链接，选填
content          TEXT           -- 内联实现说明，选填
feature_id       BIGINT FK -> features(id)   -- 与 service_id 互斥，二者至少一个非空
service_id       BIGINT FK -> services(id)   -- 与 feature_id 互斥
is_deleted       BOOLEAN DEFAULT false
created_at       TIMESTAMP
updated_at       TIMESTAMP

-- 约束：恰好一个非空
CONSTRAINT tech_docs_owner_check CHECK (
  (feature_id IS NOT NULL AND service_id IS NULL) OR
  (feature_id IS NULL AND service_id IS NOT NULL)
)
```
> 使用两个可空 FK + CHECK 约束代替 owner_type/owner_id 多态模式，PostgreSQL 可进行 FK 完整性校验。ownerType 字段不再需要，查询时用 `featureId` 或 `serviceId` 参数区分。

#### `documents`（产品文档）
```sql
id               BIGINT PK
title            VARCHAR(200) NOT NULL
doc_url          VARCHAR(500) NOT NULL
description      TEXT
feature_id       BIGINT FK -> features(id)   -- 仅挂在 Feature 下，不支持 FeatureGroup 级
is_deleted       BOOLEAN DEFAULT false
created_at       TIMESTAMP
updated_at       TIMESTAMP
```
> Document 有意设计为 Feature 级，不支持挂在 FeatureGroup 上。如未来需要 FeatureGroup 级文档，另行扩展。

### 2.2 修改已有实体

#### `features` 新增字段
```sql
feature_group_id  BIGINT FK -> feature_groups(id)   -- 可为空（向后兼容）
-- application_id 保留，不删除
```

### 2.3 修改 `relations` 表

新增 `description` 字段，用于 DEPENDS_ON 关系的说明文字：

```sql
ALTER TABLE relations ADD COLUMN description TEXT;  -- 选填，NULL 表示无说明
```

新增以下 `relation_type` 枚举值：

| sourceType | relationType | targetType | 含义 |
|------------|--------------|------------|------|
| FEATURE | DEPENDS_ON | FEATURE | A 功能依赖 B 功能 |
| API | READS | DB_TABLE | 接口读取该表 |
| API | WRITES | DB_TABLE | 接口写入该表 |

> `READS`/`WRITES` 已在历史数据中部分使用，此处正式纳入规范。

### 2.4 不变的实体

`ProductLine`、`Application`、`Domain`、`Service`、`API`、`DB_Table`、`Requirement` 结构不变。

---

## 3. 层级结构

### 产品侧（树导航 3 层）
```
ProductLine（产品线）
  └── Application（应用）
       └── FeatureGroup（大功能）    ← 新增，出现在左侧树
            └── Feature（具体功能）
                 ├── Requirement（需求）        存量
                 ├── Document（产品文档）       新增
                 └── TechDoc（技术实现）        新增（研发填写）
```

### 研发侧（树导航 2 层，不变）
```
Domain（领域）
  └── Service（服务）
       ├── API（接口）
       ├── DB_Table（数据表）
       └── TechDoc（技术实现）    新增（服务级架构文档）
```

### 跨侧关联（存储在 relations 表）
```
Feature  --USES-->     Service
Feature  --CALLS-->    API
Feature  --INVOLVES--> DB_Table
Feature  --DEPENDS_ON--> Feature（有向，A依赖B）
API      --READS/WRITES--> DB_Table（研发侧内部）
Service  --CALLS-->    Service（上下游，已有）
```

---

## 4. 页面设计

### 4.1 Feature 详情页

页面为**无 Tab 单页滚动**，分三个视觉区域：

#### 产品侧区域（蓝色边框标识）
- **描述**：富文本，可编辑
- **需求**：列表 + "＋新增需求" 行内表单
- **产品文档**：列表 + "＋新增文档" 行内表单（title + docUrl）

#### 跨侧关联区域（紫色边框标识，研发建立产研可见）

**关联资产树**（Seata 式链路树，按分组折叠）：

| 分组 | 操作入口 | 节点上下文信息 |
|------|----------|----------------|
| 关联服务 | ＋关联服务（搜索选择） | 所属域、下游服务 |
| 关联接口 | ＋关联接口（搜索选择） | 所属服务、读写的表 |
| 关联数据表 | ＋关联数据表（搜索选择） | 所属服务、被哪些接口操作 |

**功能依赖**（独立分组）：

| 子分组 | 说明 |
|--------|------|
| ↑ 本功能依赖（上游） | 本 Feature DEPENDS_ON 的其他 Feature，每条可加说明文字 |
| ↓ 被以下功能依赖（下游） | 其他 Feature DEPENDS_ON 本功能，自动反向显示，只读 |

#### 研发侧区域（绿色边框标识）
- **技术实现**：TechDoc 卡片列表，每条含标题、方案链接（选填）、实现说明（选填）
- 操作入口：＋新增（行内表单展开）

---

### 4.2 Service 详情页

页面同样无 Tab，分两个区域：

#### 研发侧区域（绿色）—— 此服务拥有的资产
- **接口列表**：展示所有 API，每条显示"写入/读取的表"；"＋新建接口"行内表单
- **数据表列表**：展示所有 DB_Table，每条显示"被哪些接口操作"；"＋新建数据表"行内表单
- **技术实现**：TechDoc 卡片，描述服务整体架构；"＋新增"行内表单

#### 跨侧关联区域（紫色）—— 关联功能（只读）
- 列出所有通过 relations 关联了该 Service 的 Feature
- 每条显示功能名、所属应用、所属大功能
- 点击可跳转到 Feature 详情（携带 `?from=service:{id}` 来源参数）
- **无添加入口**：关联由 Feature 侧发起，Service 侧只读展示

---

### 4.3 左侧树导航

#### 产品视图（三层）
```
ProductLine
  └── Application
       └── FeatureGroup    ← 可折叠
            └── Feature    ← 激活时高亮
```

#### 研发视图（二层，不变）
```
Domain
  └── Service
       ├── API
       └── DB_Table
```

两个视图切换通过顶部 Tab 或侧边图标，当前选中项在面包屑中反映。

树加载策略：
- 产品视图树：`GET /api/v1/feature-groups?applicationId=` 作为 FeatureGroup 层加载接口，与现有 Features 列表分两级懒加载
- 研发视图树：不变，沿用现有 Services + APIs + DB_Tables 加载逻辑

---

### 4.4 导航设计（方案 A：URL 来源参数）

从 Feature 跳转到 Service：URL 附加 `?from=feature:{id}`

返回按钮逻辑：
- 有 `from` 参数：显示"← 返回 {来源名称}"，点击回到来源页
- 无 `from` 参数：显示"← 返回 {父级名称}"（面包屑上级）

面包屑始终显示当前实体在其**原生层级**中的位置，`from` 参数只影响返回按钮目标，不影响面包屑。

---

## 5. Swagger / Apifox 接口导入

### 触发入口
Service 详情页接口区域的"导入接口"按钮（与现有 DDL 导入数据表对称）。

### 三步流程

**Step 1：选择来源**
- Swagger URL（OpenAPI 2.0 / 3.0）
- 上传 .json / .yaml 文件
- Apifox 导出链接
- 粘贴 JSON 文本
- 指定导入目标 Service（默认当前 Service）

**Step 2：选择接口**
- 解析后列出所有接口（方法 + 路径 + 描述）
- 按 HTTP 方法过滤（全部/POST/GET/PUT/DELETE）
- 支持全选/取消，逐条勾选
- 已存在的接口标注"已存在"并自动跳过（不重复创建）
- 底部显示摘要：将新建 N 个，跳过 M 个已存在

**Step 3：关联功能（可选）**
- 批量模式：所有导入接口 → 关联同一个 Feature（搜索选择）
- 逐条模式：每个接口单独打 Feature 标签（支持多个）
- 可点"跳过，直接导入"，事后在 Feature 详情页补充关联

### 后端处理
- 解析 API：`POST /api/v1/import/swagger/preview`，返回解析到的接口列表
- 确认导入：`POST /api/v1/import/swagger/confirm`，批量创建 API + Relations

**`preview` 响应体**：
```json
{
  "apis": [
    { "index": 0, "httpMethod": "POST", "path": "/attendance-order/start",
      "description": "按时段派单", "alreadyExists": false, "existingId": null }
  ],
  "total": 8, "newCount": 7, "existsCount": 1
}
```

**`confirm` 请求体**：
```json
{
  "serviceId": 2,
  "apis": [
    { "index": 0, "httpMethod": "POST", "path": "/attendance-order/start", "description": "按时段派单" }
  ],
  "associations": [
    { "apiIndex": 0, "featureId": 2 }
  ]
}
```

**`confirm` 响应体**：
```json
{
  "created": [
    { "index": 0, "apiId": 11, "path": "/attendance-order/start" }
  ],
  "skipped": [],
  "failed": [],
  "relationsCreated": 1
}
```
> 采用 partial-success 模式：单个接口创建失败不影响其他接口，failed 数组记录失败项供前端提示。

---

## 6. Skill 导出

### 触发入口
Feature 详情页顶部操作栏"导出 Skill 上下文"按钮。

### 导出选择器

**内容项（默认全选，可逐项取消）**：
- 基本信息（名称、描述）`产品`
- 需求列表 `产品`
- 产品文档链接 `产品`
- 关联服务 / 接口 / 表 `跨侧`
- 技术实现说明 `研发`

**依赖功能范围（单选）**：
- 仅本功能
- 本功能 + 直接上游依赖（DEPENDS_ON 的直接目标）
- 完整依赖树（递归展开所有上游，使用 visited-set 防环，发现环时截断并在导出结果中注明）

### 导出格式（Markdown）
```markdown
# {Feature.name}
> {Feature.description}

## 需求
- {Requirement.title}

## 关联资产
- 服务: {Service.name}（所属域: {Domain.name}）
- 接口: {API.method} {API.path}（写入: {tables}）
- 数据表: {Table.name}

## 技术实现
**{TechDoc.title}**
文档: {TechDoc.docUrl}
{TechDoc.content}

---
## 上游依赖: {FeatureB.name}
> 依赖说明: {relation.description}
{...同上结构递归}
```

---

## 7. 创建 / 关联交互规范

### 模式 A：关联已有资产（搜索选择）

触发：点击各分组的"＋关联"按钮  
行为：
1. 当前分组底部就地展开搜索框
2. 输入关键字，300ms 防抖后请求 `GET /api/v1/search?q=&type=`
3. 结果列表展示（名称 + 所属服务/域等上下文）
4. 点击结果即创建 Relation，关闭搜索框，新节点出现在列表
5. 搜索无结果时，底部显示"＋新建 xxx"，触发模式 B

### 模式 B：新建子资产（行内表单）

触发：点击"＋新建接口 / ＋新增需求 / ＋新增文档 / ＋新增技术实现"  
行为：
1. 在列表顶部就地展开最小化表单
2. 仅包含必填字段（API：方法 + 路径；需求：标题；文档：标题 + URL）
3. 回车 或 点击"保存"提交，立即追加到列表
4. Esc 或点"取消"收起表单

### 通用规则
- 所有操作不跳转页面、不打开独立弹窗
- 删除关联显示"移除"按钮（仅悬停时出现），点击后有 2 秒撤销提示
- 服务器错误时 Toast 提示，不清空已填内容

---

## 8. 新增 API 契约

```
# FeatureGroup CRUD
GET    /api/v1/feature-groups?applicationId=&q=
POST   /api/v1/feature-groups          { name, description, applicationId }
PUT    /api/v1/feature-groups/{id}
DELETE /api/v1/feature-groups/{id}

# Document CRUD
GET    /api/v1/documents?featureId=
POST   /api/v1/documents               { title, docUrl, description, featureId }
PUT    /api/v1/documents/{id}
DELETE /api/v1/documents/{id}

# TechDoc CRUD（featureId 与 serviceId 二选一）
GET    /api/v1/tech-docs?featureId=     -- 查询 Feature 下的 TechDoc
GET    /api/v1/tech-docs?serviceId=     -- 查询 Service 下的 TechDoc
POST   /api/v1/tech-docs               { title, docUrl, content, featureId?, serviceId? }
PUT    /api/v1/tech-docs/{id}
DELETE /api/v1/tech-docs/{id}

# Feature 依赖关系（使用现有 relations 表）
POST   /api/v1/relations               { sourceType:'FEATURE', sourceId, relationType:'DEPENDS_ON', targetType:'FEATURE', targetId, description }
DELETE /api/v1/relations/{id}

# Feature 更新（新增 featureGroupId 字段）
PUT    /api/v1/features/{id}           { ..., featureGroupId? }

# Swagger 导入
POST   /api/v1/import/swagger/preview  { sourceType, content/url, serviceId }
POST   /api/v1/import/swagger/confirm  { serviceId, apis:[{method,path,desc}], associations:[{apiIndex, featureId}] }
```

---

## 9. 实现范围与优先级

| 优先级 | 模块 | 说明 |
|--------|------|------|
| P0 | 数据模型 | feature_groups / documents / tech_docs 建表，features 加字段 |
| P0 | Feature 详情页重构 | 三区域 + 关联资产链路树 + 功能依赖 |
| P0 | Service 详情页重构 | 关联功能只读区 + 接口/表上下文显示 |
| P1 | 左侧树导航 3 层 | FeatureGroup 出现在产品视图树 |
| P1 | URL 导航栈 | ?from= 参数 + 返回按钮 |
| P1 | Swagger/Apifox 导入 | 三步导入流程 |
| P2 | Skill 导出选择器 | 内容项 + 依赖深度选择 |
