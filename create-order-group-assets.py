#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import requests
import json

BASE_URL = "http://localhost:8080"
GROUP_ID = 1

print("=========================================")
print("订单组功能资产创建脚本")
print("=========================================\n")

# 0. Dev 登录
print("[0] Dev 登录获取认证 Token...")
login_resp = requests.post(f"{BASE_URL}/auth/dev-login")
token = login_resp.json().get("data", {}).get("token")

if not token:
    print("❌ 登录失败！")
    print(f"Response: {login_resp.text}")
    exit(1)

print(f"✓ 登录成功，Token已获取\n")

headers = {
    "Content-Type": "application/json",
    "Authorization": f"Bearer {token}"
}

# 1. 创建 Domain
print("[1] 创建 Domain: 订单域...")
domain_data = {
    "name": "订单域",
    "description": "订单相关业务域，包括派单、考勤、排班等功能",
    "groupId": GROUP_ID
}
domain_resp = requests.post(f"{BASE_URL}/api/v1/domains", json=domain_data, headers=headers)
domain_id = domain_resp.json().get("data", {}).get("id")
print(f"✓ Domain 创建成功: ID={domain_id}\n")

# 2. 创建 Service 1: outsource-attendance
print("[2] 创建 Service 1: outsource-attendance...")
service1_data = {
    "domainId": domain_id,
    "name": "outsource-attendance",
    "description": "外包考勤服务，负责时段派单、订单管理、考勤记录",
    "repoUrl": "https://github.com/yourorg/outsource-attendance",
    "techConstraints": "Spring Boot 3.2, PostgreSQL, Redis",
    "implNotes": "处理实名验证、黑名单检查、规则校验等派单前置条件",
    "groupId": GROUP_ID
}
service1_resp = requests.post(f"{BASE_URL}/api/v1/services", json=service1_data, headers=headers)
service1_id = service1_resp.json().get("data", {}).get("id")
print(f"✓ Service 1 创建成功: ID={service1_id}\n")

# 3. 创建 Service 2: attendance-schedule
print("[3] 创建 Service 2: attendance-schedule...")
service2_data = {
    "domainId": domain_id,
    "name": "attendance-schedule",
    "description": "考勤排班服务，负责一口价派单、精细化派单、排班管理",
    "repoUrl": "https://github.com/yourorg/attendance-schedule",
    "techConstraints": "Spring Boot 3.2, PostgreSQL, MQ (RabbitMQ/Kafka)",
    "implNotes": "支持固定排班批量添加、精细化派单编辑，通过 MQ 触发订单创建/更新",
    "groupId": GROUP_ID
}
service2_resp = requests.post(f"{BASE_URL}/api/v1/services", json=service2_data, headers=headers)
service2_id = service2_resp.json().get("data", {}).get("id")
print(f"✓ Service 2 创建成功: ID={service2_id}\n")

# 4-7. 创建 APIs
print("[4] 创建 APIs...")
apis = [
    (service1_id, "POST", "/attendance-order/start", "按时段派单", "立即派单接口，校验实名/花名册/黑名单/规则后建订单"),
    (service1_id, "POST", "/attendance-order/scheduled/start", "定时派单", "定时派单接口，按排班计划定时执行派单"),
    (service2_id, "POST", "/api/fixed-schedule/batch-add", "一口价派单 - 批量添加", "批量添加固定排班，校验服务规格/封账/时段后写排班主从表，发 MQ 创建订单"),
    (service2_id, "POST", "/api/shop-user-schedule/fine-schedule/edit", "精细化派单 - 编辑", "编辑精细化派单，支持新增/修改/取消，校验可接单/休息时间/时段冲突，发 MQ 创建/更新/取消订单"),
]

api_ids = []
for i, (service_id, method, path, name, desc) in enumerate(apis, 1):
    api_data = {
        "serviceId": service_id,
        "httpMethod": method,
        "path": path,
        "name": name,
        "description": desc,
        "groupId": GROUP_ID
    }
    api_resp = requests.post(f"{BASE_URL}/api/v1/apis", json=api_data, headers=headers)
    api_id = api_resp.json().get("data", {}).get("id")
    api_ids.append(api_id)
    print(f"  ✓ API {i} 创建成功: ID={api_id} ({path})")

print()

# 8-13. 创建 DB_TABLEs
print("[5] 创建 DB_TABLEs...")
tables = [
    (service1_id, "attendance_order", "考勤派单订单表，存储每次派单的订单记录"),
    (service1_id, "attendance_record", "考勤记录表，存储员工的考勤打卡记录"),
    (service1_id, "attendance_task_time", "任务时段表，定义派单的时段规则"),
    (service2_id, "schedule_info", "排班主表，存储排班信息"),
    (service2_id, "schedule_info_detail", "排班详情表，存储排班的明细记录"),
    (service2_id, "user_schedule_record", "用户排班记录表，存储用户的排班分配信息"),
]

table_ids = []
for i, (service_id, name, desc) in enumerate(tables, 1):
    table_data = {
        "serviceId": service_id,
        "name": name,
        "description": desc,
        "groupId": GROUP_ID
    }
    table_resp = requests.post(f"{BASE_URL}/api/v1/db-tables", json=table_data, headers=headers)
    table_id = table_resp.json().get("data", {}).get("id")
    table_ids.append(table_id)
    print(f"  ✓ DB_TABLE {i} 创建成功: ID={table_id} ({name})")

print()

# 14. 建立关系
print("[6] 建立资产关系链...")

relations = [
    ("API", api_ids[0], "WRITES", "DB_TABLE", table_ids[0], "写入订单记录"),
    ("API", api_ids[2], "WRITES", "DB_TABLE", table_ids[3], "批量写入排班主表"),
    ("API", api_ids[3], "WRITES", "DB_TABLE", table_ids[3], "精细化派单编辑排班"),
    ("SERVICE", service1_id, "DEPENDS_ON", "DOMAIN", domain_id, "属于订单域"),
    ("SERVICE", service2_id, "DEPENDS_ON", "DOMAIN", domain_id, "属于订单域"),
]

for source_type, source_id, rel_type, target_type, target_id, note in relations:
    relation_data = {
        "sourceType": source_type,
        "sourceId": source_id,
        "relationType": rel_type,
        "targetType": target_type,
        "targetId": target_id,
        "note": note
    }
    requests.post(f"{BASE_URL}/api/v1/relations", json=relation_data, headers=headers)
    print(f"  ✓ {source_type}({source_id}) {rel_type} {target_type}({target_id})")

print("\n" + "="*41)
print("✅ 所有资产创建完成！")
print("="*41)
print(f"\n创建统计:")
print(f"  - Domain: 1 个 (ID: {domain_id})")
print(f"  - Service: 2 个 (ID: {service1_id}, {service2_id})")
print(f"  - API: 4 个 (ID: {', '.join(map(str, api_ids))})")
print(f"  - DB_TABLE: 6 个 (ID: {', '.join(map(str, table_ids))})")
print(f"\n后端访问地址: {BASE_URL}")
print(f"前端访问地址: http://localhost:5173\n")
