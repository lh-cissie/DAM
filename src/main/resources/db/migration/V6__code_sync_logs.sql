CREATE TABLE project_configs (
    id          BIGSERIAL PRIMARY KEY,
    key         VARCHAR(128) NOT NULL UNIQUE,
    value       TEXT,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE code_sync_logs (
    id            BIGSERIAL PRIMARY KEY,
    repo          VARCHAR(200) NOT NULL,
    commit_sha    VARCHAR(40)  NOT NULL,
    file_path     VARCHAR(500) NOT NULL,
    status        VARCHAR(20)  NOT NULL,
    matched_node  VARCHAR(100),
    error_msg     TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX ON code_sync_logs(commit_sha, file_path);
