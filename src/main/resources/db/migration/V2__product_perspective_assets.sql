-- V2: 产品视角资产表

CREATE TABLE product_lines (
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

CREATE TABLE applications (
    id              BIGSERIAL PRIMARY KEY,
    product_line_id BIGINT       REFERENCES product_lines(id),
    name            VARCHAR(128) NOT NULL,
    description     TEXT,
    app_type        VARCHAR(32),
    group_id        BIGINT       REFERENCES business_groups(id),
    created_by      BIGINT       REFERENCES users(id),
    updated_by      BIGINT       REFERENCES users(id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted      BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE features (
    id              BIGSERIAL PRIMARY KEY,
    application_id  BIGINT       REFERENCES applications(id),
    name            VARCHAR(128) NOT NULL,
    description     TEXT,
    group_id        BIGINT       REFERENCES business_groups(id),
    created_by      BIGINT       REFERENCES users(id),
    updated_by      BIGINT       REFERENCES users(id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted      BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE pages (
    id              BIGSERIAL PRIMARY KEY,
    application_id  BIGINT       REFERENCES applications(id),
    name            VARCHAR(128) NOT NULL,
    route_path      VARCHAR(256),
    description     TEXT,
    group_id        BIGINT       REFERENCES business_groups(id),
    created_by      BIGINT       REFERENCES users(id),
    updated_by      BIGINT       REFERENCES users(id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted      BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE requirements (
    id          BIGSERIAL PRIMARY KEY,
    feature_id  BIGINT       REFERENCES features(id),
    title       VARCHAR(256) NOT NULL,
    content     TEXT,
    source_url  VARCHAR(512),
    group_id    BIGINT       REFERENCES business_groups(id),
    created_by  BIGINT       REFERENCES users(id),
    updated_by  BIGINT       REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_applications_product_line ON applications(product_line_id);
CREATE INDEX idx_features_application ON features(application_id);
CREATE INDEX idx_pages_application ON pages(application_id);
CREATE INDEX idx_requirements_feature ON requirements(feature_id);
