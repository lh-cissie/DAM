# DAM 资产关系重设计 — P1 Backend Foundation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立 FeatureGroup / Document / TechDoc 新数据模型并通过 Flyway 迁移落库，重构 TechDoc API 支持 feature/service 双向挂载，添加 Swagger 批量导入 preview+confirm 两个端点，完成所有新增实体的 CRUD，前端 types 和 api 层同步更新。

**Architecture:**
- 单次 Flyway 迁移（V7）处理所有 schema 变更：新表 + ALTER 字段 + 约束，保持向后兼容
- 新增实体遵循现有模式：extends BaseEntity + Lombok + @Where(is_deleted=false)
- TechDoc 通过两个可空 FK（feature_id / service_id）+ CHECK 约束替代原有 docType/groupId 设计
- Swagger 导入扩展现有 ImportController，新增两个端点；解析依赖 swagger-parser 库

**Tech Stack:** Spring Boot 3 · JPA · PostgreSQL · Flyway · Lombok · swagger-parser 2.x；前端 TypeScript + Axios (http client)

---

## 文件结构

**新建（后端）：**
- `src/main/resources/db/migration/V7__feature_groups_docs_techdoc_refactor.sql`
- `src/main/java/com/dam/entity/FeatureGroup.java`
- `src/main/java/com/dam/repository/FeatureGroupRepository.java`
- `src/main/java/com/dam/service/FeatureGroupService.java`
- `src/main/java/com/dam/controller/FeatureGroupController.java`
- `src/main/java/com/dam/entity/Document.java`
- `src/main/java/com/dam/repository/DocumentRepository.java`
- `src/main/java/com/dam/controller/DocumentController.java`
- `src/main/java/com/dam/dto/SwaggerImportDto.java`
- `src/main/java/com/dam/service/SwaggerImportService.java`

**修改（后端）：**
- `src/main/java/com/dam/entity/TechDoc.java` — 替换 docType/groupId → docUrl/featureId/serviceId
- `src/main/java/com/dam/repository/TechDocRepository.java` — 添加 findByFeatureId/findByServiceId
- `src/main/java/com/dam/service/TechDocService.java` — 添加按 featureId/serviceId 查询
- `src/main/java/com/dam/controller/TechDocController.java` — GET 支持 featureId/serviceId 过滤
- `src/main/java/com/dam/entity/Feature.java` — 添加 featureGroupId 字段
- `src/main/java/com/dam/entity/AssetRelation.java` — 添加 description 字段
- `src/main/java/com/dam/entity/enums/EntityType.java` — 添加 FEATURE_GROUP, DOCUMENT
- `src/main/java/com/dam/controller/ImportController.java` — 添加 swagger preview/confirm 端点
- `pom.xml` — 添加 swagger-parser 依赖

**新建/修改（前端）：**
- `dam-web/src/types/index.ts` — 添加 FeatureGroup/Document 接口；更新 TechDoc/Feature/AssetRelation
- `dam-web/src/api/assets.ts` — 添加 CRUD 函数

---

## 任务分解

### Task 1: Flyway V7 迁移 — Schema 变更

**Files:**
- Create: `src/main/resources/db/migration/V7__feature_groups_docs_techdoc_refactor.sql`

- [ ] **Step 1: 创建迁移文件**

新建 `src/main/resources/db/migration/V7__feature_groups_docs_techdoc_refactor.sql`，写入：

```sql
-- V7: 资产关系重设计 — 新增 feature_groups / documents，重构 tech_docs，扩展 features / asset_relations

-- ── 1. 新增 feature_groups 表 ──────────────────────────────────────────────
CREATE TABLE feature_groups (
    id             BIGSERIAL    PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    description    TEXT,
    application_id BIGINT       REFERENCES applications(id),
    created_by     BIGINT       REFERENCES users(id),
    updated_by     BIGINT       REFERENCES users(id),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted     BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_feature_groups_application ON feature_groups(application_id);

-- ── 2. features 表添加 feature_group_id ────────────────────────────────────
-- 注意：原有 group_id 列 FK → business_groups（租户隔离），保留不动
ALTER TABLE features ADD COLUMN feature_group_id BIGINT REFERENCES feature_groups(id);

CREATE INDEX idx_features_feature_group ON features(feature_group_id);

-- ── 3. 新增 documents 表（产品文档，挂在 Feature 下）────────────────────────
CREATE TABLE documents (
    id          BIGSERIAL    PRIMARY KEY,
    title       VARCHAR(200) NOT NULL,
    doc_url     VARCHAR(500) NOT NULL,
    description TEXT,
    feature_id  BIGINT       NOT NULL REFERENCES features(id),
    created_by  BIGINT       REFERENCES users(id),
    updated_by  BIGINT       REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_documents_feature ON documents(feature_id);

-- ── 4. 重构 tech_docs 表 ────────────────────────────────────────────────────
-- 新增 owner 列（feature_id / service_id 二选一）
ALTER TABLE tech_docs ADD COLUMN doc_url     VARCHAR(500);
ALTER TABLE tech_docs ADD COLUMN feature_id  BIGINT REFERENCES features(id);
ALTER TABLE tech_docs ADD COLUMN service_id  BIGINT REFERENCES services(id);

-- title 改为可空（spec: 选填）
ALTER TABLE tech_docs ALTER COLUMN title DROP NOT NULL;

-- 删除旧字段（dev 环境无生产数据，可直接删除）
ALTER TABLE tech_docs DROP COLUMN IF EXISTS doc_type;
ALTER TABLE tech_docs DROP COLUMN IF EXISTS group_id;

-- 添加 CHECK 约束（NOT VALID = 不校验已有行，只校验新增/更新行）
ALTER TABLE tech_docs ADD CONSTRAINT tech_docs_owner_check
    CHECK (
        (feature_id IS NOT NULL AND service_id IS NULL) OR
        (feature_id IS NULL     AND service_id IS NOT NULL)
    ) NOT VALID;

CREATE INDEX idx_tech_docs_feature  ON tech_docs(feature_id);
CREATE INDEX idx_tech_docs_service  ON tech_docs(service_id);

-- ── 5. asset_relations 添加 description 字段 ────────────────────────────────
-- 用于 DEPENDS_ON 关系的说明文字；与已有 note 字段共存，语义不同
ALTER TABLE asset_relations ADD COLUMN description TEXT;
```

- [ ] **Step 2: 启动后端，验证迁移执行成功**

```bash
cd /c/Users/EDY/digital-asset-manager
export JAVA_HOME="/c/Users/EDY/.jdks/ms-17.0.18"
mvn spring-boot:run "-Dspring-boot.run.profiles=dev" > backend.log 2>&1 &
# 等 30 秒后检查：
grep -E "V7__|Successfully applied|Flyway error" backend.log | head -5
# Expected: "Successfully applied 1 migration to schema ... (execution time ...)"
```

- [ ] **Step 3: Commit**

```bash
git add src/main/resources/db/migration/V7__feature_groups_docs_techdoc_refactor.sql
git commit -m "feat: V7 migration — feature_groups, documents, tech_docs refactor, relations.description"
```

---

### Task 2: EntityType 枚举扩展

**Files:**
- Modify: `src/main/java/com/dam/entity/enums/EntityType.java`

- [ ] **Step 1: 添加新枚举值**

将 `EntityType.java` 修改为：

```java
package com.dam.entity.enums;

public enum EntityType {
    PRODUCT_LINE,
    APPLICATION,
    FEATURE_GROUP,   // 新增
    FEATURE,
    PAGE,
    REQUIREMENT,
    DOCUMENT,        // 新增
    DOMAIN,
    SERVICE,
    API,
    DB_TABLE,
    TECH_DOC,
    CODE_PATH
}
```

- [ ] **Step 2: 编译验证**

```bash
mvn compile -q
# Expected: BUILD SUCCESS
```

- [ ] **Step 3: Commit**

```bash
git add src/main/java/com/dam/entity/enums/EntityType.java
git commit -m "feat: add FEATURE_GROUP and DOCUMENT to EntityType enum"
```

---

### Task 3: FeatureGroup 实体 + CRUD

**Files:**
- Create: `src/main/java/com/dam/entity/FeatureGroup.java`
- Create: `src/main/java/com/dam/repository/FeatureGroupRepository.java`
- Create: `src/main/java/com/dam/service/FeatureGroupService.java`
- Create: `src/main/java/com/dam/controller/FeatureGroupController.java`

- [ ] **Step 1: 创建 FeatureGroup 实体**

新建 `src/main/java/com/dam/entity/FeatureGroup.java`：

```java
package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "feature_groups")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FeatureGroup extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "application_id")
    private Long applicationId;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;
}
```

- [ ] **Step 2: 创建 FeatureGroupRepository**

新建 `src/main/java/com/dam/repository/FeatureGroupRepository.java`：

```java
package com.dam.repository;

import com.dam.entity.FeatureGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FeatureGroupRepository extends JpaRepository<FeatureGroup, Long> {
    List<FeatureGroup> findByApplicationId(Long applicationId);
    List<FeatureGroup> findByApplicationIdAndNameContainingIgnoreCase(Long applicationId, String name);
}
```

- [ ] **Step 3: 创建 FeatureGroupService**

新建 `src/main/java/com/dam/service/FeatureGroupService.java`：

```java
package com.dam.service;

import com.dam.entity.FeatureGroup;
import com.dam.exception.BusinessException;
import com.dam.repository.FeatureGroupRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class FeatureGroupService {

    private final FeatureGroupRepository repository;

    public List<FeatureGroup> list(Long applicationId, String q) {
        if (applicationId == null) return repository.findAll();
        if (q != null && !q.isBlank()) {
            return repository.findByApplicationIdAndNameContainingIgnoreCase(applicationId, q);
        }
        return repository.findByApplicationId(applicationId);
    }

    public FeatureGroup get(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("FeatureGroup not found: " + id));
    }

    public FeatureGroup create(FeatureGroup entity, Long userId) {
        return repository.save(entity);
    }

    public FeatureGroup update(Long id, FeatureGroup patch, Long userId) {
        FeatureGroup existing = get(id);
        if (patch.getName() != null) existing.setName(patch.getName());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        if (patch.getApplicationId() != null) existing.setApplicationId(patch.getApplicationId());
        return repository.save(existing);
    }

    public void delete(Long id, Long userId) {
        FeatureGroup existing = get(id);
        existing.setIsDeleted(true);
        repository.save(existing);
    }
}
```

- [ ] **Step 4: 创建 FeatureGroupController**

新建 `src/main/java/com/dam/controller/FeatureGroupController.java`：

```java
package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.FeatureGroup;
import com.dam.security.AuthUser;
import com.dam.service.FeatureGroupService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@Tag(name = "FeatureGroups", description = "大功能分组管理")
@RestController
@RequestMapping("/api/v1/feature-groups")
@RequiredArgsConstructor
public class FeatureGroupController {

    private final FeatureGroupService service;

    @Operation(summary = "查询大功能列表")
    @GetMapping
    public ApiResponse<List<FeatureGroup>> list(
            @RequestParam(required = false) Long applicationId,
            @RequestParam(required = false) String q) {
        return ApiResponse.ok(service.list(applicationId, q));
    }

    @Operation(summary = "获取单个大功能")
    @GetMapping("/{id}")
    public ApiResponse<FeatureGroup> get(@PathVariable Long id) {
        return ApiResponse.ok(service.get(id));
    }

    @Operation(summary = "创建大功能")
    @PostMapping
    public ApiResponse<FeatureGroup> create(
            @RequestBody FeatureGroup entity,
            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.create(entity, authUser.getId()));
    }

    @Operation(summary = "更新大功能")
    @PutMapping("/{id}")
    public ApiResponse<FeatureGroup> update(
            @PathVariable Long id,
            @RequestBody FeatureGroup patch,
            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(service.update(id, patch, authUser.getId()));
    }

    @Operation(summary = "删除大功能（软删除）")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser) {
        service.delete(id, authUser.getId());
        return ApiResponse.ok();
    }
}
```

- [ ] **Step 5: 编译验证**

```bash
mvn compile -q
# Expected: BUILD SUCCESS
```

- [ ] **Step 6: 手动 API 测试（需后端运行）**

```bash
# 创建一个 FeatureGroup
curl -s -X POST http://localhost:8080/api/v1/feature-groups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"name":"排单功能组","applicationId":1}' | jq .
# Expected: {"code":200,"data":{"id":1,"name":"排单功能组",...}}

# 查询
curl -s "http://localhost:8080/api/v1/feature-groups?applicationId=1" \
  -H "Authorization: Bearer <token>" | jq .data
# Expected: array with the created group
```

- [ ] **Step 7: Commit**

```bash
git add src/main/java/com/dam/entity/FeatureGroup.java \
        src/main/java/com/dam/repository/FeatureGroupRepository.java \
        src/main/java/com/dam/service/FeatureGroupService.java \
        src/main/java/com/dam/controller/FeatureGroupController.java
git commit -m "feat: add FeatureGroup entity + CRUD endpoints"
```

---

### Task 4: Document 实体 + CRUD

**Files:**
- Create: `src/main/java/com/dam/entity/Document.java`
- Create: `src/main/java/com/dam/repository/DocumentRepository.java`
- Create: `src/main/java/com/dam/controller/DocumentController.java`

- [ ] **Step 1: 创建 Document 实体**

新建 `src/main/java/com/dam/entity/Document.java`：

```java
package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "documents")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Document extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "doc_url", nullable = false, length = 500)
    private String docUrl;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "feature_id", nullable = false)
    private Long featureId;
}
```

- [ ] **Step 2: 创建 DocumentRepository**

新建 `src/main/java/com/dam/repository/DocumentRepository.java`：

```java
package com.dam.repository;

import com.dam.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DocumentRepository extends JpaRepository<Document, Long> {
    List<Document> findByFeatureId(Long featureId);
}
```

- [ ] **Step 3: 创建 DocumentController**

Document 的操作简单（无复杂业务逻辑），直接在 controller 中调用 repository，无需单独 service：

新建 `src/main/java/com/dam/controller/DocumentController.java`：

```java
package com.dam.controller;

import com.dam.common.ApiResponse;
import com.dam.entity.Document;
import com.dam.exception.BusinessException;
import com.dam.repository.DocumentRepository;
import com.dam.security.AuthUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@Tag(name = "Documents", description = "产品文档管理")
@RestController
@RequestMapping("/api/v1/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentRepository repository;

    @Operation(summary = "查询 Feature 下的产品文档")
    @GetMapping
    public ApiResponse<List<Document>> list(@RequestParam Long featureId) {
        return ApiResponse.ok(repository.findByFeatureId(featureId));
    }

    @Operation(summary = "创建产品文档")
    @PostMapping
    public ApiResponse<Document> create(
            @RequestBody Document entity,
            @AuthenticationPrincipal AuthUser authUser) {
        return ApiResponse.ok(repository.save(entity));
    }

    @Operation(summary = "更新产品文档")
    @PutMapping("/{id}")
    public ApiResponse<Document> update(
            @PathVariable Long id,
            @RequestBody Document patch,
            @AuthenticationPrincipal AuthUser authUser) {
        Document existing = repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Document not found: " + id));
        if (patch.getTitle() != null) existing.setTitle(patch.getTitle());
        if (patch.getDocUrl() != null) existing.setDocUrl(patch.getDocUrl());
        if (patch.getDescription() != null) existing.setDescription(patch.getDescription());
        existing.setUpdatedBy(authUser.getId());
        return ApiResponse.ok(repository.save(existing));
    }

    @Operation(summary = "删除产品文档（软删除）")
    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthUser authUser) {
        Document existing = repository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Document not found: " + id));
        existing.setIsDeleted(true);
        existing.setUpdatedBy(authUser.getId());
        repository.save(existing);
        return ApiResponse.ok();
    }
}
```

- [ ] **Step 4: 编译验证**

```bash
mvn compile -q
# Expected: BUILD SUCCESS
```

- [ ] **Step 5: Commit**

```bash
git add src/main/java/com/dam/entity/Document.java \
        src/main/java/com/dam/repository/DocumentRepository.java \
        src/main/java/com/dam/controller/DocumentController.java
git commit -m "feat: add Document entity + CRUD endpoints"
```

---

### Task 5: TechDoc 重构

**背景：**
- 旧字段 `docType`、`groupId` 在 V7 迁移中已从 DB 删除
- 需更新 Java 实体反映新结构：添加 `docUrl`、`featureId`、`serviceId`；移除 `docType`、`groupId`
- Controller GET 端点添加 `featureId` / `serviceId` 参数过滤

**Files:**
- Modify: `src/main/java/com/dam/entity/TechDoc.java`
- Modify: `src/main/java/com/dam/repository/TechDocRepository.java`
- Modify: `src/main/java/com/dam/service/TechDocService.java`
- Modify: `src/main/java/com/dam/controller/TechDocController.java`

- [ ] **Step 1: 更新 TechDoc 实体**

将 `src/main/java/com/dam/entity/TechDoc.java` 完整替换为：

```java
package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "tech_docs")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TechDoc extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 200)
    private String title;

    @Column(name = "doc_url", length = 500)
    private String docUrl;

    @Column(columnDefinition = "TEXT")
    private String content;

    @Column(name = "feature_id")
    private Long featureId;

    @Column(name = "service_id")
    private Long serviceId;
}
```

- [ ] **Step 2: 更新 TechDocRepository**

读取当前 `TechDocRepository.java`，添加两个查询方法（保留其他已有方法）：

```java
import java.util.List;

// 在接口内添加：
List<TechDoc> findByFeatureId(Long featureId);
List<TechDoc> findByServiceId(Long serviceId);
```

- [ ] **Step 3: 更新 TechDocService**

现有 `TechDocService.update()` 方法（约第 39-50 行）引用了即将删除的 `docType` 和 `groupId` 字段，以及基于 `groupId` 的权限检查。需要完整替换 `update`、`delete` 方法，并移除 `checkEdit`/`checkDelete`。

**替换 `update` 方法**（原第 39-50 行）：

```java
public TechDoc update(Long id, TechDoc patch, Long userId) {
    TechDoc existing = get(id);
    if (StringUtils.hasText(patch.getTitle())) existing.setTitle(patch.getTitle());
    if (patch.getDocUrl() != null)    existing.setDocUrl(patch.getDocUrl());
    if (patch.getContent() != null)   existing.setContent(patch.getContent());
    if (patch.getFeatureId() != null) existing.setFeatureId(patch.getFeatureId());
    if (patch.getServiceId() != null) existing.setServiceId(patch.getServiceId());
    TechDoc saved = repository.save(existing);
    logService.log(userId, "UPDATE", "TECH_DOC", saved.getId(), saved.getTitle());
    eventPublisher.publishEvent(new AssetChangedEvent(EntityType.TECH_DOC, saved.getId(), "UPDATE"));
    return saved;
}
```

**替换 `delete` 方法**（原第 52-59 行）：

```java
public void delete(Long id, Long userId) {
    TechDoc existing = get(id);
    existing.setIsDeleted(true);
    repository.save(existing);
    logService.log(userId, "DELETE", "TECH_DOC", id, existing.getTitle());
    eventPublisher.publishEvent(new AssetChangedEvent(EntityType.TECH_DOC, id, "DELETE"));
}
```

**删除 `checkEdit` 和 `checkDelete` 私有方法**（原第 61-71 行）：直接删除这两个方法。

**移除不再需要的字段**：从类字段中删除 `private final PermissionService permissionService;`（以及对应 import）。

**在 `list` 方法之后新增两个查询方法**：

```java
public List<TechDoc> listByFeature(Long featureId) {
    return repository.findByFeatureId(featureId);
}

public List<TechDoc> listByService(Long serviceId) {
    return repository.findByServiceId(serviceId);
}
```

- [ ] **Step 4: 更新 TechDocController**

将 GET `/api/v1/tech-docs` 端点修改为支持 `featureId` / `serviceId` 参数：

将当前 `list` 方法替换为：

```java
@GetMapping
public ApiResponse<?> list(
        @RequestParam(required = false) Long featureId,
        @RequestParam(required = false) Long serviceId,
        @RequestParam(required = false) String q,
        Pageable pageable) {
    if (featureId != null) {
        return ApiResponse.ok(service.listByFeature(featureId));
    }
    if (serviceId != null) {
        return ApiResponse.ok(service.listByService(serviceId));
    }
    return ApiResponse.ok(service.list(q, pageable));
}
```

- [ ] **Step 5: 编译验证**

```bash
mvn compile -q
# Expected: BUILD SUCCESS（若有编译错误检查 DocType 残留引用）
```

- [ ] **Step 6: Commit**

```bash
git add src/main/java/com/dam/entity/TechDoc.java \
        src/main/java/com/dam/repository/TechDocRepository.java \
        src/main/java/com/dam/service/TechDocService.java \
        src/main/java/com/dam/controller/TechDocController.java
git commit -m "feat: refactor TechDoc — add docUrl/featureId/serviceId, remove docType/groupId"
```

---

### Task 6: Feature 添加 featureGroupId 字段

**Files:**
- Modify: `src/main/java/com/dam/entity/Feature.java`
- Modify: `src/main/java/com/dam/service/FeatureService.java` (update create/update 传递 featureGroupId)

- [ ] **Step 1: 更新 Feature 实体**

在 `Feature.java` 的 `groupId` 字段（business_groups 的租户隔离字段，保留）之后添加：

```java
@Column(name = "feature_group_id")
private Long featureGroupId;
```

完整文件变为：

```java
package com.dam.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Where;

@Entity
@Table(name = "features")
@Where(clause = "is_deleted = false")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Feature extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "application_id")
    private Long applicationId;

    @Column(nullable = false, length = 128)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "group_id")
    private Long groupId;  // 保留：FK → business_groups（租户隔离）

    @Column(name = "feature_group_id")
    private Long featureGroupId;  // 新增：FK → feature_groups（功能分组）
}
```

- [ ] **Step 2: 确认 FeatureController/FeatureService 会自动映射**

现有的 create/update 端点使用 `@RequestBody Feature entity`，Jackson 会自动映射 `featureGroupId`，无需修改。验证编译：

```bash
mvn compile -q
# Expected: BUILD SUCCESS
```

- [ ] **Step 3: Commit**

```bash
git add src/main/java/com/dam/entity/Feature.java
git commit -m "feat: add featureGroupId field to Feature entity"
```

---

### Task 7: AssetRelation 添加 description 字段

**Files:**
- Modify: `src/main/java/com/dam/entity/AssetRelation.java`

- [ ] **Step 1: 更新 AssetRelation 实体**

在 `AssetRelation.java` 的 `note` 字段之后添加 `description`：

```java
@Column(columnDefinition = "TEXT")
private String note;          // 保留原字段

@Column(columnDefinition = "TEXT")
private String description;   // 新增：DEPENDS_ON 关系说明文字
```

同时更新前端 types（Task 9 统一处理），这里只改实体。

- [ ] **Step 2: 编译验证**

```bash
mvn compile -q
# Expected: BUILD SUCCESS
```

- [ ] **Step 3: 验证 create relation API 能传 description**

现有 `AssetRelationController.create` 直接 `repository.save(relation)`，Jackson 会自动映射 `description` 字段，无需修改 controller。验证：

```bash
curl -s -X POST http://localhost:8080/api/v1/relations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "sourceType":"FEATURE","sourceId":1,
    "relationType":"DEPENDS_ON",
    "targetType":"FEATURE","targetId":2,
    "description":"读取灵工可接单时间用于排单展示"
  }' | jq .data.description
# Expected: "读取灵工可接单时间用于排单展示"
```

- [ ] **Step 4: Commit**

```bash
git add src/main/java/com/dam/entity/AssetRelation.java
git commit -m "feat: add description field to AssetRelation for DEPENDS_ON relations"
```

---

### Task 8: Swagger 导入端点

**背景：**
- 已有 `ImportController.java` 处理其他导入逻辑，Swagger 导入作为新端点添加进去
- 需要 `swagger-parser` 库解析 OpenAPI 2.0 / 3.0 规范
- 两个端点：`/import/swagger/preview`（解析+返回接口列表）和 `/import/swagger/confirm`（批量创建）

**Files:**
- Modify: `pom.xml` — 添加 swagger-parser 依赖
- Create: `src/main/java/com/dam/dto/SwaggerImportDto.java`
- Create: `src/main/java/com/dam/service/SwaggerImportService.java`
- Modify: `src/main/java/com/dam/controller/ImportController.java`

- [ ] **Step 1: 在 pom.xml 中添加 swagger-parser 依赖**

在 `pom.xml` 的 `<dependencies>` 节中添加（放在其他依赖之后）：

```xml
<!-- Swagger / OpenAPI 规范解析 -->
<dependency>
    <groupId>io.swagger.parser.v3</groupId>
    <artifactId>swagger-parser</artifactId>
    <version>2.1.22</version>
</dependency>
```

- [ ] **Step 2: 创建 SwaggerImportDto**

新建 `src/main/java/com/dam/dto/SwaggerImportDto.java`：

```java
package com.dam.dto;

import lombok.Data;
import java.util.List;

public class SwaggerImportDto {

    /** preview 请求体 */
    @Data
    public static class PreviewRequest {
        /** "url" | "json" | "yaml" */
        private String sourceType;
        /** URL 或 JSON/YAML 文本内容 */
        private String content;
        private Long serviceId;
    }

    /** preview 响应中的单条接口 */
    @Data
    public static class ApiItem {
        private int index;
        private String httpMethod;
        private String path;
        private String description;
        private boolean alreadyExists;
        private Long existingId;
    }

    /** preview 响应体 */
    @Data
    public static class PreviewResponse {
        private List<ApiItem> apis;
        private int total;
        private int newCount;
        private int existsCount;
    }

    /** confirm 请求体中单条要导入的接口 */
    @Data
    public static class ConfirmApiItem {
        private int index;
        private String httpMethod;
        private String path;
        private String description;
    }

    /** confirm 请求体中接口与功能的关联 */
    @Data
    public static class Association {
        private int apiIndex;
        private Long featureId;
    }

    /** confirm 请求体 */
    @Data
    public static class ConfirmRequest {
        private Long serviceId;
        private List<ConfirmApiItem> apis;
        private List<Association> associations;
    }

    /** confirm 响应中单条创建结果 */
    @Data
    public static class CreatedItem {
        private int index;
        private Long apiId;
        private String path;
    }

    /** confirm 响应体 */
    @Data
    public static class ConfirmResponse {
        private List<CreatedItem> created;
        private List<Integer> skipped;     // 已存在而跳过的 index 列表
        private List<String> failed;       // 创建失败的描述列表
        private int relationsCreated;
    }
}
```

- [ ] **Step 3: 创建 SwaggerImportService**

新建 `src/main/java/com/dam/service/SwaggerImportService.java`：

```java
package com.dam.service;

import com.dam.dto.SwaggerImportDto.*;
import com.dam.entity.Api;
import com.dam.entity.AssetRelation;
import com.dam.entity.enums.EntityType;
import com.dam.entity.enums.RelationType;
import com.dam.repository.ApiRepository;
import com.dam.repository.AssetRelationRepository;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.parser.OpenAPIV3Parser;
import io.swagger.v3.parser.core.models.ParseOptions;
import io.swagger.v3.parser.core.models.SwaggerParseResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class SwaggerImportService {

    private final ApiRepository apiRepository;
    private final AssetRelationRepository relationRepository;

    /**
     * 解析 OpenAPI 规范，返回接口列表（不写库）
     */
    public PreviewResponse preview(PreviewRequest req) {
        OpenAPI openAPI = parse(req.getSourceType(), req.getContent());

        List<ApiItem> items = new ArrayList<>();
        int idx = 0;
        for (Map.Entry<String, PathItem> entry : openAPI.getPaths().entrySet()) {
            String path = entry.getKey();
            PathItem pathItem = entry.getValue();

            for (Map.Entry<PathItem.HttpMethod, io.swagger.v3.oas.models.Operation> opEntry
                    : pathItem.readOperationsMap().entrySet()) {
                String method = opEntry.getKey().name();
                io.swagger.v3.oas.models.Operation op = opEntry.getValue();
                String desc = op.getSummary() != null ? op.getSummary() : "";

                // 判断是否已存在
                boolean exists = apiRepository
                        .findByServiceIdAndHttpMethodIgnoreCaseAndPath(req.getServiceId(), method, path)
                        .isPresent();

                ApiItem item = new ApiItem();
                item.setIndex(idx++);
                item.setHttpMethod(method);
                item.setPath(path);
                item.setDescription(desc);
                item.setAlreadyExists(exists);
                items.add(item);
            }
        }

        int existsCount = (int) items.stream().filter(ApiItem::isAlreadyExists).count();
        PreviewResponse resp = new PreviewResponse();
        resp.setApis(items);
        resp.setTotal(items.size());
        resp.setNewCount(items.size() - existsCount);
        resp.setExistsCount(existsCount);
        return resp;
    }

    /**
     * 确认导入：批量创建 API，建立关联关系
     */
    public ConfirmResponse confirm(ConfirmRequest req, Long userId) {
        List<CreatedItem> created = new ArrayList<>();
        List<Integer> skipped = new ArrayList<>();
        List<String> failed = new ArrayList<>();

        // 按 index 建索引
        Map<Integer, ConfirmApiItem> apiByIndex = new HashMap<>();
        for (ConfirmApiItem item : req.getApis()) {
            apiByIndex.put(item.getIndex(), item);
        }

        for (ConfirmApiItem item : req.getApis()) {
            try {
                // 已存在则跳过
                if (apiRepository.findByServiceIdAndHttpMethodIgnoreCaseAndPath(
                        req.getServiceId(), item.getHttpMethod(), item.getPath()).isPresent()) {
                    skipped.add(item.getIndex());
                    continue;
                }
                Api api = Api.builder()
                        .serviceId(req.getServiceId())
                        .httpMethod(item.getHttpMethod().toUpperCase())
                        .path(item.getPath())
                        .name(item.getPath())
                        .description(item.getDescription())
                        .build();
                Api saved = apiRepository.save(api);

                CreatedItem ci = new CreatedItem();
                ci.setIndex(item.getIndex());
                ci.setApiId(saved.getId());
                ci.setPath(saved.getPath());
                created.add(ci);
            } catch (Exception e) {
                log.error("Failed to create API index={} path={}", item.getIndex(), item.getPath(), e);
                failed.add("index=" + item.getIndex() + " path=" + item.getPath() + ": " + e.getMessage());
            }
        }

        // 建立 Feature 关联（仅对成功创建的接口）
        int relationsCreated = 0;
        if (req.getAssociations() != null) {
            Map<Integer, Long> createdIdByIndex = new HashMap<>();
            for (CreatedItem ci : created) createdIdByIndex.put(ci.getIndex(), ci.getApiId());

            for (var assoc : req.getAssociations()) {
                Long apiId = createdIdByIndex.get(assoc.getApiIndex());
                if (apiId == null) continue;
                try {
                    AssetRelation rel = AssetRelation.builder()
                            .sourceType(EntityType.FEATURE)
                            .sourceId(assoc.getFeatureId())
                            .relationType(RelationType.DESCRIBES)
                            .targetType(EntityType.API)
                            .targetId(apiId)
                            .createdBy(userId)
                            .build();
                    relationRepository.save(rel);
                    relationsCreated++;
                } catch (Exception e) {
                    log.warn("Failed to create relation for apiIndex={}", assoc.getApiIndex(), e);
                }
            }
        }

        ConfirmResponse resp = new ConfirmResponse();
        resp.setCreated(created);
        resp.setSkipped(skipped);
        resp.setFailed(failed);
        resp.setRelationsCreated(relationsCreated);
        return resp;
    }

    private OpenAPI parse(String sourceType, String content) {
        ParseOptions opts = new ParseOptions();
        opts.setResolve(true);

        SwaggerParseResult result;
        if ("url".equalsIgnoreCase(sourceType)) {
            result = new OpenAPIV3Parser().readLocation(content, null, opts);
        } else {
            result = new OpenAPIV3Parser().readContents(content, null, opts);
        }

        if (result.getOpenAPI() == null) {
            throw new IllegalArgumentException(
                "Failed to parse OpenAPI spec: " + String.join(", ", result.getMessages()));
        }
        return result.getOpenAPI();
    }
}
```

- [ ] **Step 4: 在 ApiRepository 中添加查询方法**

读取 `src/main/java/com/dam/repository/ApiRepository.java`，在接口中添加（保留已有方法）：

```java
import java.util.Optional;

// 添加：
Optional<Api> findByServiceIdAndHttpMethodIgnoreCaseAndPath(Long serviceId, String httpMethod, String path);
```

- [ ] **Step 5: 在 ImportController 中添加 swagger 端点**

读取 `src/main/java/com/dam/controller/ImportController.java`：

**a) 在类的字段声明区（`@RequiredArgsConstructor` 注入）添加一个新字段**。找到已有的 `private final` 字段列表（如 `ApiRepository`、`AssetRelationRepository` 等），在最后一个字段之后添加：

```java
private final SwaggerImportService swaggerImportService;
```

**b) 在最后一个方法之后（类关闭括号之前）添加两个新端点**：

```java
// ── Swagger / OpenAPI 接口导入 ─────────────────────────────────────────────

@Operation(summary = "解析 Swagger/OpenAPI 规范，返回接口列表（不写库）")
@PostMapping("/import/swagger/preview")
public ApiResponse<SwaggerImportDto.PreviewResponse> swaggerPreview(
        @RequestBody SwaggerImportDto.PreviewRequest req) {
    return ApiResponse.ok(swaggerImportService.preview(req));
}

@Operation(summary = "确认导入选中的接口（批量创建 + 关联）")
@PostMapping("/import/swagger/confirm")
public ApiResponse<SwaggerImportDto.ConfirmResponse> swaggerConfirm(
        @RequestBody SwaggerImportDto.ConfirmRequest req,
        @AuthenticationPrincipal AuthUser authUser) {
    return ApiResponse.ok(swaggerImportService.confirm(req, authUser.getId()));
}
```

**c) 在文件顶部 import 区域添加缺失的 import**：

```java
import com.dam.dto.SwaggerImportDto;
import com.dam.service.SwaggerImportService;
```

> **注意：** 两个新端点的路径（`/import/swagger/preview`）结合类上的 `@RequestMapping("/api/v1")` 形成完整路径 `/api/v1/import/swagger/preview`，与 Spec 一致。

- [ ] **Step 6: 编译验证**

```bash
mvn compile -q
# Expected: BUILD SUCCESS
```

如果 `ImportController` 的 `@RequestMapping` 是 `/api/v1` 而非具体路径，swagger 端点完整路径将是 `/api/v1/import/swagger/preview`（与 spec 一致）。

- [ ] **Step 7: 手动 API 测试**

准备一个简单的 OpenAPI JSON 文件 `/tmp/test-api.json`：

```json
{"openapi":"3.0.0","info":{"title":"Test","version":"1.0"},"paths":{"/test/hello":{"get":{"summary":"Hello World"}}}}
```

```bash
curl -s -X POST http://localhost:8080/api/v1/import/swagger/preview \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d "{\"sourceType\":\"json\",\"content\":$(cat /tmp/test-api.json | jq -c . | jq -Rs .),\"serviceId\":1}" \
  | jq .data
# Expected: {"apis":[{"index":0,"httpMethod":"GET","path":"/test/hello",...}],"total":1,...}
```

- [ ] **Step 8: Commit**

```bash
git add pom.xml \
        src/main/java/com/dam/dto/SwaggerImportDto.java \
        src/main/java/com/dam/service/SwaggerImportService.java \
        src/main/java/com/dam/controller/ImportController.java \
        src/main/java/com/dam/repository/ApiRepository.java
git commit -m "feat: add Swagger/OpenAPI import preview+confirm endpoints"
```

---

### Task 9: 前端 types + api 同步

**Files:**
- Modify: `dam-web/src/types/index.ts`
- Modify: `dam-web/src/api/assets.ts`

- [ ] **Step 1: 更新 types/index.ts**

**a) EntityType 添加 FEATURE_GROUP、DOCUMENT**（在 FEATURE 之前插入 FEATURE_GROUP；在 REQUIREMENT 之后插入 DOCUMENT）：

```typescript
export type EntityType =
  | 'PRODUCT_LINE'
  | 'APPLICATION'
  | 'FEATURE_GROUP'   // 新增
  | 'FEATURE'
  | 'PAGE'
  | 'REQUIREMENT'
  | 'DOCUMENT'        // 新增
  | 'DOMAIN'
  | 'SERVICE'
  | 'API'
  | 'DB_TABLE'
  | 'TECH_DOC'
  | 'CODE_PATH'
```

**b) 添加 FeatureGroup 接口**（放在 Application 之后）：

```typescript
export interface FeatureGroup {
  id: number
  applicationId?: number
  name: string
  description?: string
}
```

**c) 更新 Feature 接口**（添加 featureGroupId）：

```typescript
export interface Feature {
  id: number
  applicationId?: number
  featureGroupId?: number   // 新增
  name: string
  description: string
  groupId?: number
}
```

**d) 添加 Document 接口**（放在 Requirement 之后）：

```typescript
export interface Document {
  id: number
  featureId: number
  title: string
  docUrl: string
  description?: string
}
```

**e) 更新 TechDoc 接口**（替换旧字段）：

```typescript
export interface TechDoc {
  id: number
  title?: string
  docUrl?: string
  content?: string
  featureId?: number   // 与 serviceId 二选一
  serviceId?: number
}
```

**f) 更新 AssetRelation 接口**（添加 description）：

```typescript
export interface AssetRelation {
  id: number
  sourceType: EntityType
  sourceId: number
  relationType: RelationType
  targetType: EntityType
  targetId: number
  note?: string
  description?: string   // 新增：DEPENDS_ON 关系说明
}
```

**g) 添加 Swagger 导入 DTO 类型**（文件末尾）：

```typescript
// ── Swagger 导入 ──────────────────────────────────────────
export interface SwaggerApiItem {
  index: number
  httpMethod: string
  path: string
  description: string
  alreadyExists: boolean
  existingId?: number
}

export interface SwaggerPreviewResponse {
  apis: SwaggerApiItem[]
  total: number
  newCount: number
  existsCount: number
}

export interface SwaggerConfirmRequest {
  serviceId: number
  apis: Array<{ index: number; httpMethod: string; path: string; description: string }>
  associations: Array<{ apiIndex: number; featureId: number }>
}

export interface SwaggerConfirmResponse {
  created: Array<{ index: number; apiId: number; path: string }>
  skipped: number[]
  failed: string[]
  relationsCreated: number
}
```

- [ ] **Step 2: 更新 api/assets.ts — 添加新 CRUD 函数**

在 `dam-web/src/api/assets.ts` 末尾（或对应分区）添加：

```typescript
// ---- FeatureGroups ----
export const listFeatureGroups = (params?: { applicationId?: number; q?: string }) =>
  http.get<FeatureGroup[]>('/api/v1/feature-groups', { params }).then(r => r.data)

export const getFeatureGroup = (id: number) =>
  http.get<FeatureGroup>(`/api/v1/feature-groups/${id}`).then(r => r.data)

export const createFeatureGroup = (data: Partial<FeatureGroup>) =>
  http.post<FeatureGroup>('/api/v1/feature-groups', data).then(r => r.data)

export const updateFeatureGroup = (id: number, data: Partial<FeatureGroup>) =>
  http.put<FeatureGroup>(`/api/v1/feature-groups/${id}`, data).then(r => r.data)

export const deleteFeatureGroup = (id: number) =>
  http.delete(`/api/v1/feature-groups/${id}`).then(() => undefined)

// ---- Documents ----
export const listDocuments = (featureId: number) =>
  http.get<Document[]>('/api/v1/documents', { params: { featureId } }).then(r => r.data)

export const createDocument = (data: Partial<Document>) =>
  http.post<Document>('/api/v1/documents', data).then(r => r.data)

export const updateDocument = (id: number, data: Partial<Document>) =>
  http.put<Document>(`/api/v1/documents/${id}`, data).then(r => r.data)

export const deleteDocument = (id: number) =>
  http.delete(`/api/v1/documents/${id}`).then(() => undefined)

// ---- TechDocs (updated — supports featureId / serviceId) ----
export const listTechDocsByFeature = (featureId: number) =>
  http.get<TechDoc[]>('/api/v1/tech-docs', { params: { featureId } }).then(r => r.data)

export const listTechDocsByService = (serviceId: number) =>
  http.get<TechDoc[]>('/api/v1/tech-docs', { params: { serviceId } }).then(r => r.data)

// ---- Swagger Import ----
export const swaggerPreview = (data: {
  sourceType: 'url' | 'json' | 'yaml'
  content: string
  serviceId: number
}) => http.post<SwaggerPreviewResponse>('/api/v1/import/swagger/preview', data).then(r => r.data)

export const swaggerConfirm = (data: SwaggerConfirmRequest) =>
  http.post<SwaggerConfirmResponse>('/api/v1/import/swagger/confirm', data).then(r => r.data)
```

> 注意：确认 `api/assets.ts` 已从 `../types` import 这些类型（FeatureGroup、Document、SwaggerPreviewResponse 等），如果使用命名 import 需手动添加。

- [ ] **Step 3: TypeScript 编译检查**

```bash
cd /c/Users/EDY/digital-asset-manager/dam-web
npx tsc --noEmit 2>&1 | head -20
# Expected: 无输出（无 TS 错误）
```

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/types/index.ts dam-web/src/api/assets.ts
git commit -m "feat: update frontend types and api — FeatureGroup, Document, TechDoc refactor, swagger import"
```

---

## 验收标准汇总

- [ ] `mvn compile -q` 无报错
- [ ] `npx tsc --noEmit` 无 TS 报错
- [ ] Flyway V7 迁移执行成功（`feature_groups`、`documents` 表已建；`tech_docs` 结构已更新）
- [ ] `GET /api/v1/feature-groups?applicationId=1` 返回空数组（200）
- [ ] `POST /api/v1/feature-groups` 能创建并返回含 id 的对象
- [ ] `GET /api/v1/tech-docs?featureId=1` 返回该 Feature 下的技术文档
- [ ] `POST /api/v1/import/swagger/preview` 能解析 OpenAPI JSON 并返回接口列表
- [ ] `POST /api/v1/relations` 能传 `description` 字段并持久化

---

## 后续计划

- **P2: Feature 详情页重构** — 三区域布局 + 关联资产树（依赖本计划 API）
- **P3: Service 详情页重构** — 关联功能只读区（依赖本计划 API）
- **P4: 左侧树导航** — FeatureGroup 层 + URL `?from=` 导航（依赖 P2/P3）
- **P5: Swagger Import 前端** — 三步导入向导（依赖本计划 Task 8 端点）
- **P6: Skill 导出选择器**（依赖 P2）
