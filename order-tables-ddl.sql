-- 订单系统数据表 DDL
-- 用于批量导入到数字资产管理系统

CREATE TABLE attendance_order (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    task_time_id BIGINT NOT NULL,
    status VARCHAR(50),
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

CREATE TABLE attendance_record (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    order_id BIGINT NOT NULL,
    check_in_time TIMESTAMP,
    check_out_time TIMESTAMP,
    duration INT,
    created_at TIMESTAMP
);

CREATE TABLE attendance_task_time (
    id BIGINT PRIMARY KEY,
    task_id BIGINT NOT NULL,
    start_time TIME,
    end_time TIME,
    max_count INT,
    current_count INT,
    created_at TIMESTAMP
);

CREATE TABLE schedule_info (
    id BIGINT PRIMARY KEY,
    schedule_date DATE NOT NULL,
    service_id BIGINT NOT NULL,
    schedule_type VARCHAR(50),
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

CREATE TABLE schedule_info_detail (
    id BIGINT PRIMARY KEY,
    schedule_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    time_slot_start TIME,
    time_slot_end TIME,
    status VARCHAR(50),
    created_at TIMESTAMP
);

CREATE TABLE user_schedule_record (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    schedule_id BIGINT NOT NULL,
    accepted BOOLEAN,
    response_time TIMESTAMP,
    created_at TIMESTAMP
);
