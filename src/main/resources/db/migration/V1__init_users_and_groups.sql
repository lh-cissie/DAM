-- V1: 用户、权限表

CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    feishu_user_id  VARCHAR(64)  NOT NULL UNIQUE,
    name            VARCHAR(64)  NOT NULL,
    email           VARCHAR(128),
    avatar_url      VARCHAR(512),
    system_role     VARCHAR(32)  NOT NULL DEFAULT 'VISITOR',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE business_groups (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(64)  NOT NULL,
    description TEXT,
    created_by  BIGINT       NOT NULL REFERENCES users(id),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE group_members (
    id          BIGSERIAL PRIMARY KEY,
    group_id    BIGINT       NOT NULL REFERENCES business_groups(id),
    user_id     BIGINT       NOT NULL REFERENCES users(id),
    group_role  VARCHAR(32)  NOT NULL DEFAULT 'COLLABORATOR',
    invited_by  BIGINT       REFERENCES users(id),
    joined_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (group_id, user_id)
);

CREATE INDEX idx_group_members_user ON group_members(user_id);
CREATE INDEX idx_group_members_group ON group_members(group_id);
