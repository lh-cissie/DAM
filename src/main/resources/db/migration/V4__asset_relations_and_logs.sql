-- V4: 关联关系表 + 操作日志表

CREATE TABLE asset_relations (
    id            BIGSERIAL PRIMARY KEY,
    source_type   VARCHAR(32)  NOT NULL,
    source_id     BIGINT       NOT NULL,
    relation_type VARCHAR(32)  NOT NULL,
    target_type   VARCHAR(32)  NOT NULL,
    target_id     BIGINT       NOT NULL,
    note          TEXT,
    created_by    BIGINT       REFERENCES users(id),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (source_type, source_id, relation_type, target_type, target_id)
);

CREATE INDEX idx_asset_relations_source ON asset_relations(source_type, source_id);
CREATE INDEX idx_asset_relations_target ON asset_relations(target_type, target_id);

CREATE TABLE operation_logs (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT       NOT NULL REFERENCES users(id),
    action      VARCHAR(32)  NOT NULL,
    entity_type VARCHAR(32)  NOT NULL,
    entity_id   BIGINT,
    entity_name VARCHAR(256),
    detail      JSONB,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_operation_logs_user ON operation_logs(user_id);
CREATE INDEX idx_operation_logs_created ON operation_logs(created_at DESC);
CREATE INDEX idx_operation_logs_entity ON operation_logs(entity_type, entity_id);
