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
