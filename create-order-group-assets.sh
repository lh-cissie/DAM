#!/bin/bash

# 数字资产管理系统 - 订单组功能创建脚本
# 创建：订单组(Domain) -> 三个派单功能(Service) -> API -> DB_TABLE -> 关系链

set -e

BASE_URL="http://localhost:8080"
GROUP_ID=1         # 业务组 ID

echo "========================================="
echo "订单组功能资产创建脚本"
echo "========================================="

# 0. Dev 登录获取 Token
echo ""
echo "[0] Dev 登录获取认证 Token..."

LOGIN_RESP=$(curl -s -X POST "$BASE_URL/auth/dev-login")
TOKEN=$(echo "$LOGIN_RESP" | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "❌ 登录失败！"
  echo "Response: $LOGIN_RESP"
  exit 1
fi

echo "✓ 登录成功, Token 已获取"

# Helper function to extract ID from response
extract_id() {
  echo "$1" | grep -o '"id":[0-9]*' | head -1 | sed 's/"id"://'
}

# 1. 创建 Domain - "订单域"
echo ""
echo "[1] 创建 Domain: 订单域..."

DOMAIN_RESP=$(curl -s -X POST "$BASE_URL/api/v1/domains" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "name": "订单域",
    "description": "订单相关业务域，包括派单、考勤、排班等功能",
    "groupId": '$GROUP_ID'
  }')

DOMAIN_ID=$(extract_id "$DOMAIN_RESP")
echo "✓ Domain 创建成功: ID=$DOMAIN_ID"

# 2. 创建 Service 1: outsource-attendance (按时段派单)
echo ""
echo "[2] 创建 Service 1: outsource-attendance..."

SERVICE1_RESP=$(curl -s -X POST "$BASE_URL/api/v1/services" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "domainId": '$DOMAIN_ID',
    "name": "outsource-attendance",
    "description": "外包考勤服务，负责时段派单、订单管理、考勤记录",
    "repoUrl": "https://github.com/yourorg/outsource-attendance",
    "techConstraints": "Spring Boot 3.2, PostgreSQL, Redis",
    "implNotes": "处理实名验证、黑名单检查、规则校验等派单前置条件",
    "groupId": '$GROUP_ID'
  }')

SERVICE1_ID=$(extract_id "$SERVICE1_RESP")
echo "✓ Service 1 创建成功: ID=$SERVICE1_ID"

# 3. 创建 Service 2: attendance-schedule (一口价派单 + 精细化派单)
echo ""
echo "[3] 创建 Service 2: attendance-schedule..."

SERVICE2_RESP=$(curl -s -X POST "$BASE_URL/api/v1/services" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "domainId": '$DOMAIN_ID',
    "name": "attendance-schedule",
    "description": "考勤排班服务，负责一口价派单、精细化派单、排班管理",
    "repoUrl": "https://github.com/yourorg/attendance-schedule",
    "techConstraints": "Spring Boot 3.2, PostgreSQL, MQ (RabbitMQ/Kafka)",
    "implNotes": "支持固定排班批量添加、精细化派单编辑，通过 MQ 触发订单创建/更新",
    "groupId": '$GROUP_ID'
  }')

SERVICE2_ID=$(extract_id "$SERVICE2_RESP")
echo "✓ Service 2 创建成功: ID=$SERVICE2_ID"

# 4. 创建 API 1.1: 按时段派单 - /attendance-order/start
echo ""
echo "[4.1] 创建 API 1.1: /attendance-order/start..."

API1_RESP=$(curl -s -X POST "$BASE_URL/api/v1/apis" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE1_ID',
    "httpMethod": "POST",
    "path": "/attendance-order/start",
    "name": "按时段派单",
    "description": "立即派单接口，校验实名/花名册/黑名单/规则后建订单",
    "techConstraints": "需要准实时响应，考虑超时控制",
    "groupId": '$GROUP_ID'
  }')

API1_ID=$(extract_id "$API1_RESP")
echo "✓ API 1.1 创建成功: ID=$API1_ID"

# 5. 创建 API 1.2: 按时段派单 - /attendance-order/scheduled/start
echo ""
echo "[4.2] 创建 API 1.2: /attendance-order/scheduled/start..."

API1B_RESP=$(curl -s -X POST "$BASE_URL/api/v1/apis" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE1_ID',
    "httpMethod": "POST",
    "path": "/attendance-order/scheduled/start",
    "name": "定时派单",
    "description": "定时派单接口，按排班计划定时执行派单",
    "techConstraints": "支持批量派单，异步处理，可能有延迟",
    "groupId": '$GROUP_ID'
  }')

API1B_ID=$(extract_id "$API1B_RESP")
echo "✓ API 1.2 创建成功: ID=$API1B_ID"

# 6. 创建 API 2.1: 一口价派单 - /api/fixed-schedule/batch-add
echo ""
echo "[4.3] 创建 API 2.1: /api/fixed-schedule/batch-add..."

API2_RESP=$(curl -s -X POST "$BASE_URL/api/v1/apis" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE2_ID',
    "httpMethod": "POST",
    "path": "/api/fixed-schedule/batch-add",
    "name": "一口价派单 - 批量添加",
    "description": "批量添加固定排班，校验服务规格/封账/时段后写排班主从表，发 MQ 创建订单",
    "techConstraints": "支持大批量导入（1000+ 条），异步处理",
    "groupId": '$GROUP_ID'
  }')

API2_ID=$(extract_id "$API2_RESP")
echo "✓ API 2.1 创建成功: ID=$API2_ID"

# 7. 创建 API 2.2: 精细化派单 - /api/shop-user-schedule/fine-schedule/edit
echo ""
echo "[4.4] 创建 API 2.2: /api/shop-user-schedule/fine-schedule/edit..."

API3_RESP=$(curl -s -X POST "$BASE_URL/api/v1/apis" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE2_ID',
    "httpMethod": "POST",
    "path": "/api/shop-user-schedule/fine-schedule/edit",
    "name": "精细化派单 - 编辑",
    "description": "编辑精细化派单，支持新增/修改/取消，校验可接单/休息时间/时段冲突，发 MQ 创建/更新/取消订单",
    "techConstraints": "需要支持时段冲突检测，实时性要求高",
    "groupId": '$GROUP_ID'
  }')

API3_ID=$(extract_id "$API3_RESP")
echo "✓ API 2.2 创建成功: ID=$API3_ID"

# 8. 创建 DB_TABLE 1: attendance_order (按时段派单)
echo ""
echo "[5.1] 创建 DB_TABLE 1: attendance_order..."

DBTABLE1_RESP=$(curl -s -X POST "$BASE_URL/api/v1/db-tables" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE1_ID',
    "name": "attendance_order",
    "description": "考勤派单订单表，存储每次派单的订单记录",
    "groupId": '$GROUP_ID'
  }')

DBTABLE1_ID=$(extract_id "$DBTABLE1_RESP")
echo "✓ DB_TABLE 1 创建成功: ID=$DBTABLE1_ID"

# 9. 创建 DB_TABLE 2: attendance_record
echo ""
echo "[5.2] 创建 DB_TABLE 2: attendance_record..."

DBTABLE2_RESP=$(curl -s -X POST "$BASE_URL/api/v1/db-tables" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE1_ID',
    "name": "attendance_record",
    "description": "考勤记录表，存储员工的考勤打卡记录",
    "groupId": '$GROUP_ID'
  }')

DBTABLE2_ID=$(extract_id "$DBTABLE2_RESP")
echo "✓ DB_TABLE 2 创建成功: ID=$DBTABLE2_ID"

# 10. 创建 DB_TABLE 3: attendance_task_time
echo ""
echo "[5.3] 创建 DB_TABLE 3: attendance_task_time..."

DBTABLE3_RESP=$(curl -s -X POST "$BASE_URL/api/v1/db-tables" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE1_ID',
    "name": "attendance_task_time",
    "description": "任务时段表，定义派单的时段规则",
    "groupId": '$GROUP_ID'
  }')

DBTABLE3_ID=$(extract_id "$DBTABLE3_RESP")
echo "✓ DB_TABLE 3 创建成功: ID=$DBTABLE3_ID"

# 11. 创建 DB_TABLE 4: schedule_info (一口价派单)
echo ""
echo "[5.4] 创建 DB_TABLE 4: schedule_info..."

DBTABLE4_RESP=$(curl -s -X POST "$BASE_URL/api/v1/db-tables" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE2_ID',
    "name": "schedule_info",
    "description": "排班主表，存储排班信息",
    "groupId": '$GROUP_ID'
  }')

DBTABLE4_ID=$(extract_id "$DBTABLE4_RESP")
echo "✓ DB_TABLE 4 创建成功: ID=$DBTABLE4_ID"

# 12. 创建 DB_TABLE 5: schedule_info_detail
echo ""
echo "[5.5] 创建 DB_TABLE 5: schedule_info_detail..."

DBTABLE5_RESP=$(curl -s -X POST "$BASE_URL/api/v1/db-tables" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE2_ID',
    "name": "schedule_info_detail",
    "description": "排班详情表，存储排班的明细记录",
    "groupId": '$GROUP_ID'
  }')

DBTABLE5_ID=$(extract_id "$DBTABLE5_RESP")
echo "✓ DB_TABLE 5 创建成功: ID=$DBTABLE5_ID"

# 13. 创建 DB_TABLE 6: user_schedule_record
echo ""
echo "[5.6] 创建 DB_TABLE 6: user_schedule_record..."

DBTABLE6_RESP=$(curl -s -X POST "$BASE_URL/api/v1/db-tables" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "serviceId": '$SERVICE2_ID',
    "name": "user_schedule_record",
    "description": "用户排班记录表，存储用户的排班分配信息",
    "groupId": '$GROUP_ID'
  }')

DBTABLE6_ID=$(extract_id "$DBTABLE6_RESP")
echo "✓ DB_TABLE 6 创建成功: ID=$DBTABLE6_ID"

# 14. 建立关系链
echo ""
echo "[6] 建立资产关系链..."

# 关系 1: API 1.1 WRITES DB_TABLE 1 (attendance_order)
curl -s -X POST "$BASE_URL/api/v1/relations" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "sourceType": "API",
    "sourceId": '$API1_ID',
    "relationType": "WRITES",
    "targetType": "DB_TABLE",
    "targetId": '$DBTABLE1_ID',
    "note": "写入订单记录"
  }' > /dev/null
echo "  ✓ API /attendance-order/start -> DB_TABLE attendance_order"

# 关系 2: API 2.1 WRITES DB_TABLE 4 (schedule_info)
curl -s -X POST "$BASE_URL/api/v1/relations" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "sourceType": "API",
    "sourceId": '$API2_ID',
    "relationType": "WRITES",
    "targetType": "DB_TABLE",
    "targetId": '$DBTABLE4_ID',
    "note": "批量写入排班主表"
  }' > /dev/null
echo "  ✓ API /api/fixed-schedule/batch-add -> DB_TABLE schedule_info"

# 关系 3: API 2.2 WRITES DB_TABLE 4 (schedule_info)
curl -s -X POST "$BASE_URL/api/v1/relations" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "sourceType": "API",
    "sourceId": '$API3_ID',
    "relationType": "WRITES",
    "targetType": "DB_TABLE",
    "targetId": '$DBTABLE4_ID',
    "note": "精细化派单编辑排班"
  }' > /dev/null
echo "  ✓ API /api/shop-user-schedule/fine-schedule/edit -> DB_TABLE schedule_info"

# 关系 4: SERVICE 1 DEPENDS_ON DOMAIN
curl -s -X POST "$BASE_URL/api/v1/relations" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "sourceType": "SERVICE",
    "sourceId": '$SERVICE1_ID',
    "relationType": "DEPENDS_ON",
    "targetType": "DOMAIN",
    "targetId": '$DOMAIN_ID',
    "note": "属于订单域"
  }' > /dev/null
echo "  ✓ Service outsource-attendance -> Domain 订单域"

# 关系 5: SERVICE 2 DEPENDS_ON DOMAIN
curl -s -X POST "$BASE_URL/api/v1/relations" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "sourceType": "SERVICE",
    "sourceId": '$SERVICE2_ID',
    "relationType": "DEPENDS_ON",
    "targetType": "DOMAIN",
    "targetId": '$DOMAIN_ID',
    "note": "属于订单域"
  }' > /dev/null
echo "  ✓ Service attendance-schedule -> Domain 订单域"

echo ""
echo "========================================="
echo "✅ 所有资产创建完成！"
echo "========================================="
echo ""
echo "创建统计:"
echo "  - Domain: 1 个 (ID: $DOMAIN_ID)"
echo "  - Service: 2 个 (ID: $SERVICE1_ID, $SERVICE2_ID)"
echo "  - API: 3 个 (ID: $API1_ID, $API1B_ID, $API2_ID, $API3_ID)"
echo "  - DB_TABLE: 6 个 (ID: $DBTABLE1_ID, $DBTABLE2_ID, $DBTABLE3_ID, $DBTABLE4_ID, $DBTABLE5_ID, $DBTABLE6_ID)"
echo ""
echo "后端访问地址: $BASE_URL"
echo "前端访问地址: http://localhost:5173"
echo ""
