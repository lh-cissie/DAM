---
name: 数字资产管理系统 — 开发进度上下文
description: 记录本次会话所有修复和状态，新窗口读取此文件即可恢复上下文
type: project-context
---

# 数字资产管理系统 — 开发上下文（2026-04-13）

## 当前状态

**UI 重设计 + 资产大屏 计划执行中：Task 1–10 已完成，Task 11–14 待执行。**

分支：`feat/ui-redesign-dashboard`（从 `master` 切出）

---

## 立即执行指令

新窗口打开后，说：

> 读取这个 skill：`c:\Users\EDY\digital-asset-manager\.claude\skills\dam-dev-context.md`，然后继续用 Subagent 驱动方式执行计划，从 **Task 11** 开始。计划文件：`C:/Users/EDY/digital-asset-manager/docs/superpowers/plans/2026-04-13-ui-redesign-dashboard.md`

---

## 计划进度（14个 Task）

| Task | 内容 | 状态 | Commit |
|------|------|------|--------|
| 1 | Design Tokens（tokens.css + entityColors.ts）+ recharts 安装 | ✅ 完成 | `c4c5c10` |
| 2 | `/dashboard` 路由骨架 | ✅ 完成 | `b7ee5ad` |
| 3 | IconSidebar 深色 + 大屏图标 | ✅ 完成 | `31effca` |
| 4 | AppLayout TopBar 深色 + 面包屑 | ✅ 完成 | `0340c56` |
| 5 | GlobalSearchBar 深色适配 | ✅ 完成 | `6d84394` |
| 6 | LoginPage 深色毛玻璃 | ✅ 完成 | `ac4212a` |
| 7 | GlobalGraphView 深色 + 毛玻璃工具栏 | ✅ 完成 | `ec168c9` |
| 8 | SkillExport / AssetTree / DetailTab 升级 | ✅ 完成 | `07d4cdf` |
| 8.5 | AssetDetailPage Header Band | ✅ 完成 | `fe62484` |
| 9 | 后端 DashboardController + DashboardService | ✅ 完成 | `b96e5e0` + `f65f6ca` |
| 10 | 前端 Dashboard API（api/dashboard.ts）+ KpiCard | ✅ 完成 | `ee670a6` |
| 11 | Dashboard 三张图表（Donut/Bar/Area） | ⏳ 待执行 | — |
| 12 | Dashboard HotGraphMini（G6 force）| ⏳ 待执行 | — |
| 13 | Dashboard 主页面组装 | ⏳ 待执行 | — |
| 14 | 回归验证 | ⏳ 待执行 | — |

---

## Task 11–13 关键信息

### Task 11 需新建3个文件：
- `dam-web/src/pages/Dashboard/EntityDistributionChart.tsx`（Donut，用 recharts PieChart）
- `dam-web/src/pages/Dashboard/RelationDistributionChart.tsx`（Bar，用 recharts BarChart）
- `dam-web/src/pages/Dashboard/GrowthTrendChart.tsx`（Area，用 recharts AreaChart）
- 依赖 `../../constants/entityColors`（`ENTITY_COLORS`, `ENTITY_LABELS`）和 `../../api/dashboard` 中的类型

### Task 12 需新建：
- `dam-web/src/pages/Dashboard/HotGraphMini.tsx`（AntV G6 v5 force 布局，动态 import）
- 节点点击跳转 `/assets/${entityType.toLowerCase()}/${pgId}`

### Task 13 需新建 + 修改：
- 新建：`dam-web/src/pages/Dashboard/Dashboard.module.css`
- 修改：`dam-web/src/pages/Dashboard/index.tsx`（完整替换为组装后的 Dashboard 页面）
- 使用 `@tanstack/react-query` 的 `useQuery` 拉取数据

---

## 重要的已知偏差（Task 9 中发现）

- `ApiResponse.ok()` 而非 `.success()`（codebase 实际方法名）
- 实体类有 `@Where(clause = "is_deleted = false")`，所以直接用 `count()` 而非 `countByIsDeletedFalse()`
- `buildHotEdges` 已优化为 `findTopEdges(200)` 有界查询（防止 `findAll()` 全表扫描）

---

## 设计方案 B 核心要点

- **Shell（TopBar + Sidebar）**：深色 `#0F172A`，主强调色 `#3B82F6`
- **内容工作区（产品/研发/详情）**：浅色 `#F8FAFC`（保持阅读舒适）
- **大屏 `/dashboard`**：完全深色，6 KPI 卡片 + 3 图表 + 热点图谱
- **Sidebar Active**：左侧 2px 蓝色竖条 + `rgba(59,130,246,0.12)` 背景
- **登录页**：毛玻璃卡片（`backdrop-filter: blur(20px)`）

---

## 环境状态

| 工具 | 状态 |
|------|------|
| Java 17 (`C:\Users\EDY\.jdks\ms-17.0.18`) | ✅ |
| Docker Desktop（PostgreSQL 16 + Redis 7 + Neo4j 5）| ✅ 每次开机需 `docker-compose up -d` |
| Node.js v24.14.0 | ✅ |
| Maven 3.9.11 | ✅ bash 中用 `JAVA_HOME="C:/Users/EDY/.jdks/ms-17.0.18" mvn ...` |

---

## 启动命令

```powershell
# 1. Docker
cd C:/Users/EDY/digital-asset-manager
docker-compose up -d

# 2. 后端（PowerShell）
$env:JAVA_HOME = "C:\Users\EDY\.jdks\ms-17.0.18"
mvn spring-boot:run "-Dspring-boot.run.profiles=dev"

# 3. 前端
cd C:/Users/EDY/digital-asset-manager/dam-web
npm run dev
# 访问 http://localhost:5173
```

---

## 已有资产数据

### 产品视角
| 类型 | 名称 | ID |
|------|------|----|
| ProductLine | 众包用工平台 | **3** |
| Application | 灵工端 | 1 |
| Application | 店长端 | 2 |
| Feature | 可接单时间（灵工端）| 1 |
| Feature | 精细化按时段排单（店长端）| 2 |

### 技术视角
| 类型 | 名称 | ID |
|------|------|----|
| Domain | 订单域 | 1 |
| Service | order-facade | 1 |
| Service | outsource-attendance | 2 |
| API | POST /partial-side/save（facade）| 1 |
| DB_TABLE | attendance_partial_side_with_settings | 1 |
| TechDoc | 可接单时间功能 - 需求文档 | 4 |
| TechDoc | 可接单时间功能 - 技术方案文档 | 5 |

> ⚠️ 脏数据：`product_lines` id=1,2 可软删除：
> ```sql
> UPDATE product_lines SET is_deleted = true WHERE id IN (1, 2);
> ```

---

## 技术栈

| 层 | 技术 |
|----|------|
| 后端 | Spring Boot 3.2.4, Java 17 |
| 数据库 | PostgreSQL 16 + Neo4j 5 + Redis 7 |
| 前端 | React 18 + TypeScript + Vite + Ant Design 5 |
| 图可视化 | AntV G6 v5 + ReactFlow |
| 图表 | Recharts 2.x（已安装）|

---

## 关键配置

| 变量 | 值 |
|------|-----|
| `FEISHU_APP_ID` | `placeholder`（用 Dev Login）|
| `JWT_SECRET` | `dev-secret-key-at-least-32-chars-long-for-hs256` |
| `Neo4j 密码` | `dam_local` |
| `DB` | `jdbc:postgresql://localhost:5432/dam` user/pass: `dam` |
| `ANTHROPIC_API_KEY` | 未配置（AI 匹配功能需要）|
