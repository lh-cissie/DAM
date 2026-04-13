# P2 graph-engine 实施计划

**范围**：Neo4j 接入 + PostgreSQL→Neo4j 数据同步 + 关联关系图谱 API + 图遍历服务 + Redis 缓存  
**依赖**：P1 backend-core（实体 CRUD、AssetRelation 模型、JWT 认证）  
**产出物**：图谱可查询，多跳遍历可用，Skill 导出所需图遍历接口就绪，P4/P5 可直接调用

---

## 任务拆分

### Step 1 — Neo4j 接入与配置

**目标**：将 Neo4j 加入项目依赖，配置连接，建立节点/边的基础模型

**任务列表**：

1. `docker-compose.yml` 增加 Neo4j 服务：
   ```yaml
   neo4j:
     image: neo4j:5
     ports:
       - "7474:7474"   # Browser UI
       - "7687:7687"   # Bolt
     environment:
       NEO4J_AUTH: neo4j/dam_local
     volumes:
       - neo4j_data:/data
   ```

2. `pom.xml` 增加依赖：
   ```xml
   <dependency>
     <groupId>org.springframework.boot</groupId>
     <artifactId>spring-boot-starter-data-neo4j</artifactId>
   </dependency>
   ```

3. `application-dev.yml` 增加 Neo4j 配置：
   ```yaml
   spring:
     neo4j:
       uri: bolt://localhost:7687
       authentication:
         username: neo4j
         password: ${NEO4J_PASSWORD:dam_local}
   ```

4. 建立 Neo4j 节点实体（`graph/` 包）：

   ```java
   // 所有资产节点的公共属性
   @Node
   public abstract class AssetNode {
       @Id String nodeId;        // 格式："{entityType}_{id}"，如 "FEATURE_42"
       Long pgId;                // 对应 PostgreSQL 的主键
       String entityType;        // PRODUCT_LINE | APPLICATION | FEATURE | ... （枚举值）
       String name;
       String summary;           // 简短摘要（<100字），用于第3层遍历时只返回摘要
       Long groupId;
   }
   ```

   分别为 10 种实体建 `@Node` 子类（`FeatureNode`、`ServiceNode`、`ApiNode` 等），各自附加关键业务字段（不完整复制 PG 数据，只存图遍历需要的字段）。

5. 建立 Neo4j 关系实体（10 种边）：

   ```java
   @RelationshipProperties
   public class AssetRelationship {
       @RelationshipId Long id;
       String relationType;      // CALLS | DEPENDS_ON | READS | WRITES | OWNS | MAPPED_TO | DEFINES | DESCRIBES
       String note;              // DEPENDS_ON 的备注
       Long pgRelationId;        // 对应 asset_relations 表的 id
   }
   ```

   在 `FeatureNode` 上用 `@Relationship` 声明出边，如：
   ```java
   @Relationship(type = "CALLS", direction = OUTGOING)
   List<ApiNode> calledApis;
   ```

**验收**：`Neo4jHealthIndicator` 在 `/actuator/health` 中显示 UP

---

### Step 2 — PostgreSQL → Neo4j 数据同步

**目标**：保持 Neo4j 图谱与 PostgreSQL 实体数据一致，支持增量同步

**同步策略**：

- **写时同步**（主策略）：P1 的 CRUD 操作完成后，事务提交后异步触发 Neo4j 更新
- **全量重建**（兜底）：提供管理接口，可触发全量从 PG 重建 Neo4j（用于数据修复）

**任务列表**：

1. `GraphSyncService`：核心同步逻辑

   ```java
   public interface GraphSyncService {
       // 节点同步
       void syncNode(EntityType type, Long pgId);        // 新建或更新节点
       void deleteNode(EntityType type, Long pgId);       // 删除节点
       // 边同步
       void syncRelation(Long pgRelationId);              // 新建边
       void deleteRelation(Long pgRelationId);            // 删除边
       // 全量重建
       void rebuildAll();
   }
   ```

2. 在 P1 各实体 `ServiceImpl` 的 create/update/delete 方法中，通过 Spring 事件（`ApplicationEventPublisher`）发布 `AssetChangedEvent`，`GraphSyncService` 监听并异步执行：

   ```java
   @EventListener
   @Async
   public void onAssetChanged(AssetChangedEvent event) {
       syncNode(event.getEntityType(), event.getEntityId());
   }
   ```

3. `AssetRelationService` 的 create/delete 同样发布事件，触发 Neo4j 边的同步

4. 节点字段映射规则（PG → Neo4j 只同步必要字段）：

   | 实体 | 同步到 Neo4j 的字段 |
   |------|-------------------|
   | Feature | name、summary（取 description 前 100 字）、appId、groupId |
   | Service | name、summary、domainId、techConstraints（前200字）、groupId |
   | Api | name、httpMethod、path、summary、serviceId、groupId |
   | DbTable | name、summary、serviceId、groupId |
   | 其他实体 | name、summary、parentId、groupId |

5. 管理接口（SYSTEM_ADMIN only）：
   - `POST /admin/graph/rebuild` — 触发全量重建（异步，返回任务 ID）
   - `GET /admin/graph/rebuild/{taskId}` — 查询重建进度

**验收**：
- 创建一个 Feature 节点 → Neo4j Browser 中可查到对应节点
- 删除该 Feature → Neo4j 节点同步删除
- `POST /admin/graph/rebuild` 后，Neo4j 与 PG 数据一致

---

### Step 3 — 图遍历核心服务

**目标**：实现 Skill 导出引擎所需的图遍历逻辑，支持3层策略

**遍历规则（来自设计文档）**：

| 层级 | 内容 | 展开程度 |
|------|------|---------|
| 第1层（必加载）| Feature 自身 PRD（Requirement）、调用的 API、相关 Page | 全量字段 |
| 第2层（按重要性）| API 对应的 Table、所属 Service、TechDoc、CodePath | 全量字段 |
| 第3层（只加摘要）| DEPENDS_ON 的其他 Feature | 只返回 name + summary + keyConstraints + 加载指引 |
| 截断 | 依赖的依赖（递归第3层以上）| 不加载 |

**任务列表**：

1. `GraphTraversalService`：

   ```java
   public interface GraphTraversalService {
       /**
        * 以某个 Feature 为入口，执行3层图遍历，返回结构化上下文
        */
       FeatureContextResult traverseFromFeature(Long featureId);

       /**
        * 以某个 Service 为入口，遍历其拥有的 API、Table、CodePath
        */
       ServiceContextResult traverseFromService(Long serviceId);

       /**
        * 查询某节点的直接邻居（1跳），用于详情页「关系图」标签
        */
       NodeNeighborsResult getNeighbors(EntityType type, Long id, int depth);
   }
   ```

2. `FeatureContextResult` 数据结构：

   ```java
   public class FeatureContextResult {
       // 第1层
       FeatureDetail feature;               // Feature 全量字段
       List<RequirementDetail> requirements; // PRD 内容
       List<ApiDetail> apis;                 // 调用的接口（全量）
       List<PageDetail> pages;               // 相关页面（全量）

       // 第2层
       List<TableDetail> tables;             // API 读写的数据表
       List<ServiceDetail> services;         // 接口所属服务（含 techConstraints）
       List<TechDocDetail> techDocs;         // 关联技术文档
       List<CodePathDetail> codePaths;       // 代码路径

       // 第3层
       List<DependencyFeatureSummary> dependencyFeatures;  // DEPENDS_ON 的 Feature 摘要
   }

   public class DependencyFeatureSummary {
       Long featureId;
       String name;
       String summary;
       String keyConstraints;    // 从 techConstraints 中提炼的关键约束（<200字）
       String skillFilePath;     // 加载指引：.claude/skills/{name}.md
   }
   ```

3. Neo4j Cypher 查询实现（`GraphTraversalRepository`）：

   ```cypher
   // 查询 Feature 的第1层（PRD + API + Page）
   MATCH (f:Feature {pgId: $featureId})
   OPTIONAL MATCH (f)<-[:DEFINES]-(r:Requirement)
   OPTIONAL MATCH (f)-[:CALLS]->(a:Api)
   OPTIONAL MATCH (f)<-[:BELONGS_TO]-(p:Page)
   RETURN f, collect(r), collect(a), collect(p)

   // 查询第2层（从 API 向下展开 Table、Service）
   MATCH (f:Feature {pgId: $featureId})-[:CALLS]->(a:Api)
   OPTIONAL MATCH (a)-[:READS|WRITES]->(t:DbTable)
   OPTIONAL MATCH (a)<-[:OWNS]-(s:Service)
   OPTIONAL MATCH (s)-[:MAPPED_TO]->(cp:CodePath)
   RETURN collect(distinct t), collect(distinct s), collect(distinct cp)

   // 查询第3层（DEPENDS_ON 的其他 Feature，只返回摘要）
   MATCH (f:Feature {pgId: $featureId})-[:DEPENDS_ON]->(dep:Feature)
   RETURN dep.pgId, dep.name, dep.summary
   ```

4. 对于第3层的 `keyConstraints`：从 PG 中读取对应 Feature 关联 Service 的 `tech_constraints` 字段，取前200字（图遍历拿到 pgId 后回查 PG，不存到 Neo4j）

**验收**：
- 调用 `traverseFromFeature(featureId)` 返回完整3层结构
- 第3层只返回摘要，不递归展开
- 无数据时各集合为空列表（不报错）

---

### Step 4 — Redis 缓存

**目标**：对高频图遍历结果缓存，减少 Neo4j 查询压力

**缓存策略**：

| 缓存 Key | 内容 | TTL | 失效时机 |
|---------|------|-----|---------|
| `graph:feature:{id}` | `traverseFromFeature` 结果 | 10 分钟 | Feature 或其关联节点变更时主动清除 |
| `graph:service:{id}` | `traverseFromService` 结果 | 10 分钟 | Service 或其关联节点变更时主动清除 |
| `graph:neighbors:{type}:{id}` | 1跳邻居 | 5 分钟 | 关联关系变更时主动清除 |
| `search:index` | business-index 全量数据 | 30 分钟 | 任意资产变更时清除 |

**任务列表**：

1. 配置 `RedisTemplate<String, String>`，使用 JSON 序列化（Jackson）

2. `GraphCacheService`：
   - `get(key)` / `set(key, value, ttl)` / `delete(key)` / `deleteByPattern(pattern)`
   - 封装 JSON 序列化，泛型支持 `<T>`

3. 在 `GraphTraversalServiceImpl` 方法上加 `@Cacheable`（Spring Cache + Redis），或手动调用 `GraphCacheService`（推荐手动，便于精确控制失效）

4. 缓存失效联动：在 `GraphSyncService.syncNode/deleteNode/syncRelation/deleteRelation` 执行后，调用 `GraphCacheService.deleteByPattern` 清除受影响的缓存 key

5. `application.yml` Redis 配置：
   ```yaml
   spring:
     data:
       redis:
         host: ${REDIS_HOST:localhost}
         port: ${REDIS_PORT:6379}
         timeout: 2000ms
   ```

**验收**：
- 首次调用图遍历：Redis 无 key → 查 Neo4j → 写入 Redis
- 第二次调用：命中 Redis，不查 Neo4j（日志中无 Cypher 执行）
- 更新 Feature → Redis 对应 key 自动清除

---

### Step 5 — 影响范围查询 API

**目标**：提供"谁依赖我"的反向查询，支持全局图谱视图的「排查影响范围」场景

**任务列表**：

1. `GraphQueryService`（补充）：

   ```java
   // 查询所有依赖某 Service 的上游节点（反向 CALLS）
   List<NodeRef> findUpstream(EntityType type, Long id, int maxDepth);

   // 查询某节点影响到的所有下游节点
   List<NodeRef> findDownstream(EntityType type, Long id, int maxDepth);

   // 查找两个节点之间的路径（用于图谱高亮）
   List<List<NodeRef>> findPaths(EntityType fromType, Long fromId, EntityType toType, Long toId);
   ```

2. Cypher 查询（影响范围，最多3跳防止爆炸）：
   ```cypher
   MATCH path = (target {pgId: $id})<-[:CALLS|DEPENDS_ON*1..3]-(upstream)
   RETURN nodes(path), relationships(path)
   ```

3. REST API：
   ```
   GET /api/v1/graph/upstream?type=SERVICE&id=42&depth=3
   GET /api/v1/graph/downstream?type=FEATURE&id=10&depth=3
   GET /api/v1/graph/paths?fromType=FEATURE&fromId=10&toType=API&toId=55
   GET /api/v1/graph/neighbors?type=SERVICE&id=42&depth=2
   ```

4. `GET /api/v1/graph/subgraph?type=FEATURE&id=10` — 返回某节点的局部子图（节点列表 + 边列表），供前端 P3 详情页「关系图」标签渲染

   返回格式：
   ```json
   {
     "nodes": [
       { "id": "FEATURE_10", "entityType": "FEATURE", "name": "用户注册", "pgId": 10 },
       { "id": "API_55", "entityType": "API", "name": "POST /users/register", "pgId": 55 }
     ],
     "edges": [
       { "source": "FEATURE_10", "target": "API_55", "relationType": "CALLS" }
     ]
   }
   ```

**验收**：
- `GET /api/v1/graph/downstream?type=SERVICE&id=1&depth=2` 返回正确的下游节点树
- `GET /api/v1/graph/subgraph?type=FEATURE&id=10` 返回可供 React Flow 直接渲染的节点+边格式

---

### Step 6 — Skill 导出数据接口

**目标**：提供 P5 skill-engine 所需的所有数据接口，P5 只负责渲染格式，P2 负责图遍历取数

**任务列表**：

1. `SkillDataService`（为 P5 准备，P2 实现数据层）：

   ```java
   public interface SkillDataService {
       /**
        * 给定一批节点（用户在预览页勾选的），返回完整数据集
        * 供 P5 的 SkillRenderer 渲染为 .md 文件
        */
       SkillDataSet collectData(List<NodeRef> selectedNodes);
   }
   ```

2. `SkillDataSet` 结构（5层，对应设计文档）：

   ```java
   public class SkillDataSet {
       // 层1：业务背景
       List<RequirementDetail> requirements;
       List<FeatureDetail> features;

       // 层2：接口定义
       List<ApiDetail> apis;

       // 层3：技术约束
       Map<Long, String> serviceTechConstraints;   // serviceId → techConstraints
       Map<Long, String> apiTechConstraints;        // apiId → techConstraints

       // 层4：已知问题
       List<TechDocDetail> techDocs;
       // TODO 注释在 techConstraints 字段中（代码同步引擎提炼，P5阶段接入）

       // 层5：代码路径
       List<CodePathDetail> codePaths;

       // 第3层依赖摘要
       List<DependencyFeatureSummary> dependencyFeatures;
   }
   ```

3. REST API：
   ```
   POST /api/v1/skill-data/collect
   Body: { "nodes": [{ "entityType": "FEATURE", "id": 10 }, ...] }
   ```
   内部调用 `GraphTraversalService`，聚合后返回 `SkillDataSet`

4. `GET /api/v1/skill-data/suggest?q=xxx` — 根据文字描述，匹配相关节点（业务索引搜索），返回推荐节点列表（为入口B的预览页服务）：
   - 从 `business-index` 数据中按关键词匹配
   - 返回 `{ nodes: [...], confidence: 0.8 }` 格式
   - 置信度阈值 > 0.6 才返回（在接口层过滤，供前端展示用）
   - **注意**：P2 只做关键词匹配（PostgreSQL ILIKE），Claude API 语义匹配在 P5 实现

**验收**：
- `POST /api/v1/skill-data/collect` 传入 Feature 节点，返回完整5层 `SkillDataSet`
- `GET /api/v1/skill-data/suggest?q=支付` 返回相关节点列表

---

## 技术注意事项

1. **Neo4j 事务隔离**：Neo4j 写操作在独立事务中执行，不与 PostgreSQL 事务混合；同步失败写入告警日志，不影响主流程（PG 数据为 source of truth）
2. **Cypher 深度限制**：所有 `*1..n` 跳查询强制最大深度 ≤ 3，防止环形图导致查询爆炸；`LIMIT 200` 兜底
3. **节点ID设计**：`nodeId = "{entityType}_{pgId}"`（字符串），Neo4j 内部 id 不对外暴露；所有接口用 `pgId` 标识节点，前端无需感知 Neo4j 内部
4. **Spring Data Neo4j vs 原生 Cypher**：简单 CRUD 用 `Neo4jRepository`，多跳遍历用 `@Query` 写原生 Cypher
5. **缓存穿透防护**：图遍历结果为空时也缓存（存空对象），TTL 缩短为 1 分钟
6. **全量重建幂等**：重建时先 `MATCH (n) DETACH DELETE n` 清空，再重新导入；生产环境重建前先确认，接口需 SYSTEM_ADMIN 权限

---

## 交付检查清单

完成 P2 时，以下全部为 ✓ 状态：

- [ ] Neo4j 在 Docker Compose 启动，`/actuator/health` neo4j 显示 UP
- [ ] 创建 Feature 后，Neo4j Browser 可查到 `Feature` 节点
- [ ] 创建关联关系后，Neo4j 中出现对应边
- [ ] `traverseFromFeature` 返回正确的3层结构
- [ ] 第3层 `dependencyFeatures` 只含摘要，不递归展开
- [ ] 二次调用图遍历命中 Redis 缓存（查看日志无 Cypher 输出）
- [ ] 资产变更后 Redis 缓存自动失效
- [ ] `GET /api/v1/graph/downstream` 返回影响范围树
- [ ] `GET /api/v1/graph/subgraph` 返回 React Flow 兼容格式
- [ ] `POST /api/v1/skill-data/collect` 返回完整 SkillDataSet
- [ ] `POST /admin/graph/rebuild` 全量重建成功
- [ ] `mvn test` 图遍历单元测试通过（Mock Neo4j）

---

## 下一步

P2 完成后，并行启动：
- **P3 frontend-core**（依赖 P1 的 CRUD API，可与 P2 并行）
- **P5 skill-engine**（依赖 P2 的 `SkillDataService`，实现 Claude API 语义匹配 + .md 渲染）

P4 global-graph-view 需等 P2 + P3 均完成后启动。
