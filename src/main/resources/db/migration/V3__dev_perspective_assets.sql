-- V3: 研发视角资产表

CREATE TABLE domains (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(128) NOT NULL,
    description TEXT,
    group_id    BIGINT       REFERENCES business_groups(id),
    created_by  BIGINT       REFERENCES users(id),
    updated_by  BIGINT       REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE services (
    id               BIGSERIAL PRIMARY KEY,
    domain_id        BIGINT       REFERENCES domains(id),
    name             VARCHAR(128) NOT NULL,
    description      TEXT,
    repo_url         VARCHAR(512),
    tech_constraints TEXT,
    impl_notes       TEXT,
    group_id         BIGINT       REFERENCES business_groups(id),
    created_by       BIGINT       REFERENCES users(id),
    updated_by       BIGINT       REFERENCES users(id),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted       BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE apis (
    id               BIGSERIAL PRIMARY KEY,
    service_id       BIGINT       REFERENCES services(id),
    http_method      VARCHAR(16)  NOT NULL,
    path             VARCHAR(512) NOT NULL,
    name             VARCHAR(128),
    description      TEXT,
    request_schema   JSONB,
    response_schema  JSONB,
    tech_constraints TEXT,
    group_id         BIGINT       REFERENCES business_groups(id),
    created_by       BIGINT       REFERENCES users(id),
    updated_by       BIGINT       REFERENCES users(id),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted       BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE db_tables (
    id          BIGSERIAL PRIMARY KEY,
    service_id  BIGINT       REFERENCES services(id),
    name        VARCHAR(128) NOT NULL,
    description TEXT,
    ddl         TEXT,
    group_id    BIGINT       REFERENCES business_groups(id),
    created_by  BIGINT       REFERENCES users(id),
    updated_by  BIGINT       REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE tech_docs (
    id          BIGSERIAL PRIMARY KEY,
    title       VARCHAR(256) NOT NULL,
    content     TEXT,
    doc_type    VARCHAR(32),
    group_id    BIGINT       REFERENCES business_groups(id),
    created_by  BIGINT       REFERENCES users(id),
    updated_by  BIGINT       REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE code_paths (
    id          BIGSERIAL PRIMARY KEY,
    service_id  BIGINT       REFERENCES services(id),
    repo_name   VARCHAR(128) NOT NULL,
    file_path   VARCHAR(512) NOT NULL,
    description TEXT,
    group_id    BIGINT       REFERENCES business_groups(id),
    created_by  BIGINT       REFERENCES users(id),
    updated_by  BIGINT       REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_services_domain ON services(domain_id);
CREATE INDEX idx_apis_service ON apis(service_id);
CREATE INDEX idx_db_tables_service ON db_tables(service_id);
CREATE INDEX idx_code_paths_service ON code_paths(service_id);
