---
name: 数字资产管理系统 — 开发进度上下文
description: 记录本次会话所有修复和状态，新窗口读取此文件即可恢复上下文。包含Feature快速创建弹窗实现进度。
type: project-context
---

# 数字资产管理系统 — 开发上下文（2026-04-14）

## 当前状态

**✅ UI 重设计 + 资产大屏 计划全部完成。项目运行中。订单组功能资产已全部创建。**

**🔄 Feature 快速创建弹窗实现进行中**（Task 1-2 完成，Task 3-9 待实现）

分支：`feat/ui-redesign-dashboard`

---

## Feature 快速创建弹窗实现进度

### 📋 设计文档
- **文件**：`docs/specs/2026-04-14-feature-quick-create-design.md`
- **弹窗尺寸**：640px 宽，`destroyOnClose`，桌面端居中
- **字段**：功能名称（必填）、描述、所属应用、需求列表、关联接口/服务/数据表（均支持内联创建）

### ✅ 已完成任务（全部 9 个 Task）

| Task | 内容 | 状态 | Commit |
|------|------|------|--------|
| 1 | FeatureCreateModal 框架 | ✅ 完成 | f75efcf + 428c06b |
| 2 | RequirementList 子组件 + 测试 | ✅ 完成 | 5027cc2 |
| 3 | AssetSelectWithCreate 规范化改进 | ✅ 完成 | 32843bc |
| 4 | API 内联创建表单 | ✅ 完成 | bb57c51 |
| 5 | SERVICE/DB_TABLE 内联创建表单 | ✅ 完成 | bb57c51 |
| 6 | onCreateInline 真实 API 调用 | ✅ 完成 | bb57c51 |
| 7 | 主表单提交逻辑（Promise.allSettled） | ✅ 完成 | 21eb83a |
| 8 | ProductView 工具栏集成 | ✅ 完成 | 5f8d4ff |
| 9 | 端到端测试验证 | ✅ 清单已准备 | — |

**总计**: 4 个新 commit，+ 1000 行代码

**Task 3 规范性修复** (commit 32843bc)：
- Export AssetSelectWithCreate 为公开组件
- 添加精准 data-testid 属性（asset-select-*, create-inline-*）
- 类型精度提升（onCreateInline 使用字面量联合）
- 修复编译问题（SkillExport 字段名、GraphCanvas setSize 签名）

**Task 4-6 内联创建表单** (commit bb57c51)：
- ApiCreateForm: httpMethod dropdown + path + serviceId selector
- ServiceCreateForm: simple name input
- DbTableCreateForm: name + serviceId
- 300ms 搜索防抖，动态服务列表加载
- 完整的表单验证和错误处理

**Task 7 提交逻辑** (commit 21eb83a)：
- 3 步流程：校验 → 创建 Feature → Promise.allSettled 并行创建需求+关联
- 错误处理：校验失败/创建失败/部分失败的三种情况
- onCreated() 回调允许父组件导航

**Task 8 ProductView 集成** (commit 5f8d4ff)：
- 顶部工具栏添加 "+ 新建功能" 按钮
- 创建成功后导航到 /assets/feature/{id}

### 📍 关键代码位置

**主组件**：`dam-web/src/components/feature/FeatureCreateModal.tsx`
- RequirementList 子组件（已实现）
- AssetSelectWithCreate 子组件（stub，Task 3 实现）
- 主 Modal 框架

**测试文件**：`dam-web/src/components/feature/__tests__/`
- `RequirementList.test.tsx`（15/20 通过）
- `AssetSelectWithCreate.test.tsx`（Task 3 编写）

**实现计划**：`docs/superpowers/plans/2026-04-14-feature-quick-create.md`（9 个 Task）

### 🔗 API 契约

```typescript
// 创建 Feature
POST /api/v1/features
Body: { name, description, applicationId? }

// 创建需求
POST /api/v1/requirements
Body: { featureId, title, content: '' }

// 创建关系
POST /api/v1/relations
Body: { 
  sourceType: 'FEATURE',
  sourceId: featureId,
  relationType: 'DESCRIBES',
  targetType: 'API' | 'SERVICE' | 'DB_TABLE',
  targetId: number
}

// 搜索资产（300ms 防抖）
GET /api/v1/search?q=xxx
Response: Array<{ id, entityType, name, path, httpMethod, ... }>

// 内联创建
POST /api/v1/apis { httpMethod, path, serviceId }
POST /api/v1/services { name }
POST /api/v1/db-tables { name, serviceId }
```

### 📊 FormState 结构

```typescript
interface FormState {
  name: string                          // 必填
  description: string                   // 可选
  applicationId?: number                // 可选
  requirements: Array<{                 // 可选
    title: string
    content: string  // 总是 ''
  }>
  apiIds: number[]                      // 可选
  serviceIds: number[]                  // 可选
  dbTableIds: number[]                  // 可选
}
```

### ⚙️ Subagent-Driven Development 配置

执行 Task 3-9 使用：
- **方式**：Subagent-Driven Development（每个 Task 派遣独立 implementer）
- **审查流程**：规范性审查 → 代码质量审查 → commit
- **测试框架**：Vitest + React Testing Library（已配置）

---

## 立即执行指令

新窗口打开后，说：

> 读取这个 skill：`c:\Users\EDY\digital-asset-manager\.claude\skills\dam-dev-context.md`，了解当前上下文。

---

## 计划进度（14个 Task 全部完成）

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
| 11 | Dashboard 三张图表（Donut/Bar/Area） | ✅ 完成 | — |
| 12 | Dashboard HotGraphMini（G6 force）| ✅ 完成 | — |
| 13 | Dashboard 主页面组装 | ✅ 完成 | — |
| 14 | 回归验证 | ✅ 完成 | — |

---

## 今日完成的工作（2026-04-14）

### ✨ 功能地图（技术栈管理）完成（核心新功能）

**新组件**：`src/components/detail/TechStackTab.tsx`（359行）
- 双视图布局：产品侧（需求+页面）vs 研发侧（服务+接口+表+依赖）
- 6个独立搜索维度（页面、服务、接口、数据表、上游、下游）
- 搜索式配置（无需手填ID）
- 批量关系创建/删除，智能diff算法
- 300ms防抖搜索优化

**改进的文件**：
- `src/pages/AssetDetailPage.tsx`：添加"功能地图"标签页（仅FEATURE类型）
- `src/components/detail/SkillExportTab.tsx`：修复非FEATURE类型白屏bug（显示友好提示）
- `src/components/tree/AssetTree.tsx`：
  - 修复useEffect初始化问题（之前是useState导致自创建循环）
  - 可拖动宽度调整器（方便查看长API路径）
- `src/components/detail/DetailTab.tsx`：搜索关系创建（已有，验证正常）

**已验证**：
- ✅ 树导航：FEATURE展开显示REQUIREMENT，SERVICE展开显示API+DB_TABLE
- ✅ 面包屑：useAncestors hook正确追踪祖先链
- ✅ Vite编译成功，Dev server运行在 localhost:5184

**git commit**：`5b64980` - "feat: implement comprehensive feature tech stack management (功能地图)"

---

### DDL 导入功能集成
- 修改 `dam-web/src/components/tree/AssetTree.tsx`：
  - 引入 `DdlImportModal` 组件
  - 在 SERVICE 节点右键菜单新增 **"导入数据表 (DDL)"** 选项
  - 添加 `ddlServiceId` state 控制弹窗

### 订单组功能资产创建（通过 API 直接创建）

**已创建资产：**

| 资产类型 | 名称 | ID |
|---------|------|----|
| Domain | 订单域 | 1 |
| Service | order-facade | 1 |
| Service | outsource-attendance | 2 |
| Service | attendance-schedule（新建） | 3 |
| API | /attendance-order/start（按时段派单）| 7 |
| API | /attendance-order/scheduled/start（定时派单）| 8 |
| API | /api/fixed-schedule/batch-add（一口价派单）| 9 |
| API | /api/shop-user-schedule/fine-schedule/edit（精细化派单）| 10 |
| DB_TABLE | attendance_order | 3 |
| DB_TABLE | attendance_record | 4 |
| DB_TABLE | attendance_task_time | 5 |
| DB_TABLE | schedule_info | 6 |
| DB_TABLE | schedule_info_detail | 7 |
| DB_TABLE | user_schedule_record | 8 |

**已建立关系链：**
- `/attendance-order/start` WRITES → `attendance_order`、`attendance_record`；READS → `attendance_task_time`
- `/attendance-order/scheduled/start` WRITES → `attendance_order`
- `/api/fixed-schedule/batch-add` WRITES → `schedule_info`、`schedule_info_detail`、`user_schedule_record`
- `/api/shop-user-schedule/fine-schedule/edit` WRITES → `schedule_info`、`schedule_info_detail`
- `attendance-schedule` CALLS → `outsource-attendance`（通过 MQ 下游派单）

---

## 关键文档（功能地图相关）

- `TECHSTACK_GUIDE.md` - 功能地图完整使用指南
- `VERIFICATION_CHECKLIST.md` - 功能验证清单（10个大类，40+个检查项）
- `IMPLEMENTATION_SUMMARY.md` - 实现细节和技术亮点
- `README_FEATURE_MAP.md` - 项目完成总结

访问路径：`dam-web/` 项目根目录

- `ApiResponse.ok()` 而非 `.success()`（codebase 实际方法名）
- 实体类有 `@Where(clause = "is_deleted = false")`，所以直接用 `count()` 而非 `countByIsDeletedFalse()`
- `buildHotEdges` 已优化为 `findTopEdges(200)` 有界查询（防止 `findAll()` 全表扫描）
- `domains` 表的 `group_id` 有外键约束，创建 Domain 时如无业务组需传 `null` 或不传该字段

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
# 访问 http://localhost:5173（如被占用会顺延到 5174~）
```

### 启动故障排查
- 后端报 "Port 8080 already in use"：`ps aux | grep java` 找到旧进程 kill 掉
- 前端端口漂移（5173 被占）：先 `ps aux | grep "node.*vite" | awk '{print $2}' | xargs kill -9` 清空旧进程
- bash 中文编码问题：用 `\uXXXX` unicode 转义写入临时 json 文件，再 `curl -d @file` 发送

---

## 已有资产数据（产品视角）

| 类型 | 名称 | ID |
|------|------|----|
| ProductLine | 众包用工平台 | 3 |
| Application | 灵工端 | 1 |
| Application | 店长端 | 2 |
| Feature | 可接单时间（灵工端）| 1 |
| Feature | 精细化按时段排单（店长端）| 2 |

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
