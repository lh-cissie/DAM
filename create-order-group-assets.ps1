# 数字资产管理系统 - 订单组功能创建脚本 (PowerShell)

$BASE_URL = "http://localhost:8080"
$GROUP_ID = 1

Write-Host "=========================================`n订单组功能资产创建脚本`n=========================================" -ForegroundColor Cyan

# 0. Dev 登录
Write-Host "[0] Dev 登录获取认证 Token..." -ForegroundColor Yellow
$loginResp = Invoke-RestMethod -Uri "$BASE_URL/auth/dev-login" -Method POST
$token = $loginResp.data.token

if (-not $token) {
    Write-Host "❌ 登录失败！" -ForegroundColor Red
    exit 1
}

Write-Host "✓ 登录成功，Token已获取`n" -ForegroundColor Green

$headers = @{
    "Content-Type"  = "application/json"
    "Authorization" = "Bearer $token"
}

# 1. 创建 Domain
Write-Host "[1] 创建 Domain: 订单域..." -ForegroundColor Yellow
$domainData = @{
    name        = "订单域"
    description = "订单相关业务域，包括派单、考勤、排班等功能"
    groupId     = $GROUP_ID
} | ConvertTo-Json -Encoding UTF8

$domainResp = Invoke-RestMethod -Uri "$BASE_URL/api/v1/domains" -Method POST -Headers $headers -Body $domainData -ContentType "application/json; charset=UTF-8"
$domainId = $domainResp.data.id
Write-Host "✓ Domain 创建成功: ID=$domainId`n" -ForegroundColor Green

# 2. 创建 Service 1: outsource-attendance
Write-Host "[2] 创建 Service 1: outsource-attendance..." -ForegroundColor Yellow
$service1Data = @{
    domainId        = $domainId
    name            = "outsource-attendance"
    description     = "外包考勤服务，负责时段派单、订单管理、考勤记录"
    repoUrl         = "https://github.com/yourorg/outsource-attendance"
    techConstraints = "Spring Boot 3.2, PostgreSQL, Redis"
    implNotes       = "处理实名验证、黑名单检查、规则校验等派单前置条件"
    groupId         = $GROUP_ID
} | ConvertTo-Json -Encoding UTF8

$service1Resp = Invoke-RestMethod -Uri "$BASE_URL/api/v1/services" -Method POST -Headers $headers -Body $service1Data -ContentType "application/json; charset=UTF-8"
$service1Id = $service1Resp.data.id
Write-Host "✓ Service 1 创建成功: ID=$service1Id`n" -ForegroundColor Green

# 3. 创建 Service 2: attendance-schedule
Write-Host "[3] 创建 Service 2: attendance-schedule..." -ForegroundColor Yellow
$service2Data = @{
    domainId        = $domainId
    name            = "attendance-schedule"
    description     = "考勤排班服务，负责一口价派单、精细化派单、排班管理"
    repoUrl         = "https://github.com/yourorg/attendance-schedule"
    techConstraints = "Spring Boot 3.2, PostgreSQL, MQ (RabbitMQ/Kafka)"
    implNotes       = "支持固定排班批量添加、精细化派单编辑，通过 MQ 触发订单创建/更新"
    groupId         = $GROUP_ID
} | ConvertTo-Json -Encoding UTF8

$service2Resp = Invoke-RestMethod -Uri "$BASE_URL/api/v1/services" -Method POST -Headers $headers -Body $service2Data -ContentType "application/json; charset=UTF-8"
$service2Id = $service2Resp.data.id
Write-Host "✓ Service 2 创建成功: ID=$service2Id`n" -ForegroundColor Green

# 4-7. 创建 APIs
Write-Host "[4] 创建 APIs..." -ForegroundColor Yellow

$apis = @(
    @{ serviceId = $service1Id; method = "POST"; path = "/attendance-order/start"; name = "按时段派单"; desc = "立即派单接口，校验实名/花名册/黑名单/规则后建订单" },
    @{ serviceId = $service1Id; method = "POST"; path = "/attendance-order/scheduled/start"; name = "定时派单"; desc = "定时派单接口，按排班计划定时执行派单" },
    @{ serviceId = $service2Id; method = "POST"; path = "/api/fixed-schedule/batch-add"; name = "一口价派单 - 批量添加"; desc = "批量添加固定排班，校验服务规格/封账/时段后写排班主从表，发 MQ 创建订单" },
    @{ serviceId = $service2Id; method = "POST"; path = "/api/shop-user-schedule/fine-schedule/edit"; name = "精细化派单 - 编辑"; desc = "编辑精细化派单，支持新增/修改/取消，校验可接单/休息时间/时段冲突，发 MQ 创建/更新/取消订单" }
)

$apiIds = @()
$i = 1
foreach ($api in $apis) {
    $apiData = @{
        serviceId       = $api.serviceId
        httpMethod      = $api.method
        path            = $api.path
        name            = $api.name
        description     = $api.desc
        groupId         = $GROUP_ID
    } | ConvertTo-Json -Encoding UTF8

    $apiResp = Invoke-RestMethod -Uri "$BASE_URL/api/v1/apis" -Method POST -Headers $headers -Body $apiData -ContentType "application/json; charset=UTF-8"
    $apiId = $apiResp.data.id
    $apiIds += $apiId
    Write-Host "  ✓ API $i 创建成功: ID=$apiId ($($api.path))" -ForegroundColor Green
    $i++
}

Write-Host ""

# 8-13. 创建 DB_TABLEs
Write-Host "[5] 创建 DB_TABLEs..." -ForegroundColor Yellow

$tables = @(
    @{ serviceId = $service1Id; name = "attendance_order"; desc = "考勤派单订单表，存储每次派单的订单记录" },
    @{ serviceId = $service1Id; name = "attendance_record"; desc = "考勤记录表，存储员工的考勤打卡记录" },
    @{ serviceId = $service1Id; name = "attendance_task_time"; desc = "任务时段表，定义派单的时段规则" },
    @{ serviceId = $service2Id; name = "schedule_info"; desc = "排班主表，存储排班信息" },
    @{ serviceId = $service2Id; name = "schedule_info_detail"; desc = "排班详情表，存储排班的明细记录" },
    @{ serviceId = $service2Id; name = "user_schedule_record"; desc = "用户排班记录表，存储用户的排班分配信息" }
)

$tableIds = @()
$i = 1
foreach ($table in $tables) {
    $tableData = @{
        serviceId   = $table.serviceId
        name        = $table.name
        description = $table.desc
        groupId     = $GROUP_ID
    } | ConvertTo-Json -Encoding UTF8

    $tableResp = Invoke-RestMethod -Uri "$BASE_URL/api/v1/db-tables" -Method POST -Headers $headers -Body $tableData -ContentType "application/json; charset=UTF-8"
    $tableId = $tableResp.data.id
    $tableIds += $tableId
    Write-Host "  ✓ DB_TABLE $i 创建成功: ID=$tableId ($($table.name))" -ForegroundColor Green
    $i++
}

Write-Host ""

# 14. 建立关系
Write-Host "[6] 建立资产关系链..." -ForegroundColor Yellow

$relations = @(
    @{ sourceType = "API"; sourceId = $apiIds[0]; relType = "WRITES"; targetType = "DB_TABLE"; targetId = $tableIds[0]; note = "写入订单记录" },
    @{ sourceType = "API"; sourceId = $apiIds[2]; relType = "WRITES"; targetType = "DB_TABLE"; targetId = $tableIds[3]; note = "批量写入排班主表" },
    @{ sourceType = "API"; sourceId = $apiIds[3]; relType = "WRITES"; targetType = "DB_TABLE"; targetId = $tableIds[3]; note = "精细化派单编辑排班" },
    @{ sourceType = "SERVICE"; sourceId = $service1Id; relType = "DEPENDS_ON"; targetType = "DOMAIN"; targetId = $domainId; note = "属于订单域" },
    @{ sourceType = "SERVICE"; sourceId = $service2Id; relType = "DEPENDS_ON"; targetType = "DOMAIN"; targetId = $domainId; note = "属于订单域" }
)

foreach ($rel in $relations) {
    $relData = @{
        sourceType   = $rel.sourceType
        sourceId     = $rel.sourceId
        relationType = $rel.relType
        targetType   = $rel.targetType
        targetId     = $rel.targetId
        note         = $rel.note
    } | ConvertTo-Json -Encoding UTF8

    Invoke-RestMethod -Uri "$BASE_URL/api/v1/relations" -Method POST -Headers $headers -Body $relData -ContentType "application/json; charset=UTF-8" | Out-Null
    Write-Host "  ✓ $($rel.sourceType)($($rel.sourceId)) $($rel.relType) $($rel.targetType)($($rel.targetId))" -ForegroundColor Green
}

Write-Host ""
Write-Host "=========================================`n✅ 所有资产创建完成！`n=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "创建统计:" -ForegroundColor Yellow
Write-Host "  - Domain: 1 个 (ID: $domainId)"
Write-Host "  - Service: 2 个 (ID: $service1Id, $service2Id)"
Write-Host "  - API: 4 个 (ID: $($apiIds -join ', '))"
Write-Host "  - DB_TABLE: 6 个 (ID: $($tableIds -join ', '))"
Write-Host ""
Write-Host "后端访问地址: $BASE_URL" -ForegroundColor Cyan
Write-Host "前端访问地址: http://localhost:5173" -ForegroundColor Cyan
Write-Host ""
