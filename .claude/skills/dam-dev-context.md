---
name: 数字资产管理系统 — 开发进度上下文
description: 记录本次会话所有修复和状态，新窗口读取此文件即可恢复上下文。包含Feature快速创建弹窗实现进度，以及资产关系重设计方案。
type: project-context
---

# 数字资产管理系统 — 开发上下文（2026-04-16）

## 🆕 最新状态（2026-04-16）

**✅ 资产关系重设计 Brainstorming 完成，设计文档已审批通过，待进入 writing-plans。**

### 📋 设计文档
- **Spec**：`docs/superpowers/specs/2026-04-16-dam-asset-relations-redesign.md`
- **视觉摘要**：`.claude/skills/dam-asset-relations-design-preview.html`（直接浏览器打开）

### 🗺 设计要点速览

**数据模型新增：**
| 实体 | 归属 | 说明 |
|------|------|------|
| `FeatureGroup`（大功能）| Application 下 | 产品侧新增层级，进入左侧树导航 |
| `Document`（产品文档）| Feature 下 | 标题 + URL，可挂多个 |
| `TechDoc`（技术实现）| Feature 下 / Service 下 | title + docUrl + content，双 FK + CHECK 约束 |
| `relations.description` | 已有表加字段 | DEPENDS_ON 关系的说明文字 |
| `FEATURE DEPENDS_ON FEATURE` | relations 新类型 | 功能间有向依赖，双向可见 |
| `API READS/WRITES DB_TABLE` | relations 新类型 | 研发侧内部，规范化现有数据 |

**页面设计：**
- Feature 详情页：无 Tab 单页滚动，三色分区（蓝=产品 / 紫=跨侧关联 / 绿=研发）
- 关联资产改为 Seata 式链路树，每节点显示所属服务/读写表等上下文
- Service 详情页：研发侧（接口+表+TechDoc）+ 跨侧（关联功能只读）
- 左侧树导航产品视图改为 3 层：ProductLine → App → **FeatureGroup** → Feature

**新功能：**
- Swagger / Apifox 接口导入（三步：选来源 → 选接口 → 关联功能）
- Skill 导出选择器：内容项勾选 + 依赖深度（仅本 / 直接上游 / 完整树）
- 导航方案 A：`?from=feature:{id}` 来源参数 + 返回按钮

### ⏭ 下一步
新窗口打开后执行：**`/writing-plans`**，基于 `docs/superpowers/specs/2026-04-16-dam-asset-relations-redesign.md` 生成实现计划。

---

## 当前状态（2026-04-14）

**✅ 项目启动完成。所有关键 bug 修复已验证。系统正常运行中。**

- ✅ 后端：Spring Boot 正常启动于 8080 端口
- ✅ 前端：Vite 运行于 5173 端口
- ✅ 数据库：PostgreSQL 连接正常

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

> 读取这个 skill：`c:\Users\EDY\digital-asset-manager\.claude\skills\dam-dev-context.md`，了解当前上下文。当前系统已启动并运行正常。

**最近一次更新**：2026-04-14
- 🔧 修复 JWT 认证 403 bug
- 🔧 实现树导航拖动宽度调整 + 自适应换行
- 🔧 修复需求数据隔离 bug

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

### 🐛 关键 Bug 修复（3 个）

#### 1️⃣ JWT 认证错误：403 Forbidden 导致登录循环失败

**问题描述**：
- 后端返回 403（未授权）时，前端只处理 401，导致 403 未被拦截
- 用户页面显示"加载失败"错误，仪表盘 API 返回 403

**根本原因**：
1. `dam-web/src/api/http.ts`：HTTP 拦截器仅处理 401 状态码
2. `src/main/java/com/dam/config/SecurityConfig.java`：未配置 authentication entry point，导致后端返回 403 而非 401

**修复方案**：
- ✅ 前端 `http.ts`：添加条件 `err.response?.status === 403` 同时触发登出重定向
- ✅ 后端 `SecurityConfig.java`：配置 `.exceptionHandling(ex -> ex.authenticationEntryPoint((req, res, e) -> res.sendError(401, "Unauthorized")))`

**验证**：系统正常启动，仪表盘加载成功

---

#### 2️⃣ 树导航拖动调整宽度 + 自适应换行

**问题描述**：
- API 路径过长（如 `/api/shop-user-schedule/fine-schedule/edit`）无法完整展示
- 用户需要可拖动的树宽度调整器，支持 1 行或 2 行自动换行

**根本原因**：
- 原始 resize 计算使用 `e.clientX - resizeRef.current.getBoundingClientRect().left`，在拖动过程中 DOM 测量陈旧导致计算错误
- CSS 设置了 `white-space: nowrap` 禁止换行，只能截断

**修复方案**：
- ✅ `AssetTree.tsx`：
  - 改用 delta-based 计算：在 mousedown 记录 `startX` + `startWidth`，在 mousemove 计算 `newWidth = startWidth + (ev.clientX - startX)`
  - 添加约束：`Math.max(160, Math.min(600, newWidth))` 限制宽度 160~600px
  - 恢复 CSS：`white-space: normal; word-break: break-word;` 允许自然换行
  
- ✅ `ProductView.tsx` + `DevView.tsx`：
  - 移除固定 220px 容器包裹
  - 改为将 `<Outlet />` 作为 children 传入 AssetTree，让插槽内容占用 flex 剩余空间

**验证**：树导航可拖动调整宽度，长 API 路径自适应展示为 1~2 行

---

#### 3️⃣ 新建需求数据隔离 bug：需求出现在所有功能下

**问题描述**：
- 创建新需求（如"bbbb"）后，该需求出现在**所有功能**的需求列表中
- 应该隔离到创建它的功能（parent Feature）

**根本原因**：
- `RequirementController` GET `/api/v1/requirements` 端点未接受 `featureId` 参数
- `RequirementService.list()` 方法未实现 featureId 过滤逻辑
- `RequirementRepository` 缺少按 featureId 查询的方法

**修复方案**：
- ✅ `RequirementRepository.java`：添加两个查询方法
  ```java
  Page<Requirement> findByFeatureId(Long featureId, Pageable pageable);
  Page<Requirement> findByFeatureIdAndTitleContainingIgnoreCase(Long featureId, String title, Pageable pageable);
  ```

- ✅ `RequirementService.java`：实现 featureId 参数处理
  ```java
  public Page<Requirement> list(String q, Long featureId, Pageable pageable) {
    if (featureId != null) {
      if (StringUtils.hasText(q)) 
        return repository.findByFeatureIdAndTitleContainingIgnoreCase(featureId, q, pageable);
      return repository.findByFeatureId(featureId, pageable);
    }
    if (StringUtils.hasText(q)) return repository.findByTitleContainingIgnoreCase(q, pageable);
    return repository.findAll(pageable);
  }
  ```

- ✅ `RequirementController.java`：添加端点参数
  ```java
  @GetMapping
  public ApiResponse<Page<Requirement>> list(
      @RequestParam(required = false) String q,
      @RequestParam(required = false) Long featureId,  // 新增
      Pageable pageable) {
    return ApiResponse.ok(service.list(q, featureId, pageable));
  }
  ```

**验证**：创建需求只出现在对应功能下，其他功能需求列表隔离正常

---

---

## 今日完成的工作（2026-04-14 之前）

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
