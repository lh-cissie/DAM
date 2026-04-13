# P3 frontend-core 实施计划

**范围**：React 骨架 + 四栏布局 + 目录树 + 详情页（含基本信息、关系图、Skill导出标签）+ 批量导入向导  
**依赖**：P1 backend-core（所有 CRUD API、JWT 认证、飞书登录）  
**产出物**：可用的资产管理 Web UI，研发/产品可完整维护资产，P4 在此基础上插入全局图谱视图

---

## 技术栈

| 用途 | 选型 |
|------|------|
| 框架 | React 18 + TypeScript |
| 构建 | Vite |
| 路由 | React Router v6 |
| 状态管理 | Zustand（轻量，避免 Redux 复杂度）|
| 请求 | TanStack Query（缓存 + loading 状态）+ Axios |
| UI 组件 | Ant Design 5 |
| 图关系（局部）| React Flow（详情页 1-2 跳局部图）|
| 全局图谱 | AntV G6（P4 阶段，P3 占位即可）|
| 代码编辑器 | CodeMirror 6（DDL/Swagger 导入预览）|
| Markdown | `@uiw/react-md-editor`（实现笔记编辑器）|

---

## 任务拆分

### Step 1 — 项目骨架与工程配置

**任务列表**：

1. Vite + React + TypeScript 初始化：
   ```
   npm create vite@latest dam-web -- --template react-ts
   cd dam-web && npm install
   ```

2. 安装核心依赖：
   ```
   npm install antd @ant-design/icons react-router-dom zustand
   npm install @tanstack/react-query axios
   npm install reactflow @uiw/react-md-editor
   npm install @codemirror/view @codemirror/lang-sql @codemirror/lang-json
   ```

3. 目录结构：
   ```
   src/
   ├── api/           # Axios 请求封装，按实体分文件
   ├── components/    # 通用组件
   │   ├── layout/    # 四栏布局骨架
   │   ├── tree/      # 目录树
   │   ├── detail/    # 详情页框架
   │   └── common/    # 搜索框、标签、权限守卫等
   ├── pages/         # 路由页面（产品视角、研发视角、全局图谱占位、Skill导出占位）
   ├── stores/        # Zustand store
   ├── hooks/         # 自定义 hooks
   ├── types/         # TypeScript 类型定义
   └── utils/         # 工具函数
   ```

4. `vite.config.ts` 配置代理（开发环境转发到后端 8080）：
   ```ts
   server: { proxy: { '/api': 'http://localhost:8080', '/auth': 'http://localhost:8080' } }
   ```

5. Axios 实例：统一注入 `Authorization: Bearer <token>` Header，拦截 401 跳转飞书登录

**验收**：`npm run dev` 启动，浏览器打开空白页无报错

---

### Step 2 — 飞书 OAuth 登录页

**任务列表**：

1. `/login` 路由：显示「使用飞书登录」按钮
   - 点击 → 调 `GET /auth/feishu/login` 拿授权 URL → `window.location.href` 跳转

2. `/auth/callback` 路由：飞书回调落地页
   - 从 URL 参数取 `code` → 调 `GET /auth/feishu/callback?code=xxx` → 拿 JWT → 存 `localStorage`
   - 成功后跳转 `/`，失败显示错误提示

3. `useAuthStore`（Zustand）：存储 `{ token, user, isLoggedIn }`，提供 `login/logout` action

4. 路由守卫 `PrivateRoute`：未登录自动重定向 `/login`

**验收**：完整走通飞书登录，登录后 `localStorage` 有 token，刷新不丢失

---

### Step 3 — 四栏布局骨架

**整体结构**（来自设计文档）：
```
┌──────────────────────────────────────────────────────────┐
│                    全局搜索栏（顶部）                        │
├──┬──────────────┬───────────────────────────────────────┤
│  │              │                                        │
│图│   目录树      │         详情区域                        │
│标│   220px      │         （flex-grow）                   │
│栏│              │                                        │
│48│              │                                        │
│px│              │                                        │
└──┴──────────────┴───────────────────────────────────────┘
```

**任务列表**：

1. `AppLayout` 组件：CSS Grid 实现四栏，响应式（窄屏隐藏目录树，顶部搜索栏始终显示）

2. **图标栏**（48px 宽，垂直排列）：
   - 📦 产品视角（`/product`）
   - ⚙️ 研发视角（`/dev`）
   - 🕸️ 全局图谱（`/graph`，P4 实现，P3 占位显示「即将上线」）
   - 📤 Skill 导出（`/skill`，P5 实现，P3 占位）
   - 底部：👤 当前用户头像 + 退出登录

3. **顶部全局搜索栏**：
   - 调 `GET /api/v1/search?q=xxx` 跨实体搜索
   - 下拉显示结果（按实体类型分组）
   - 点击结果项 → 跳转对应详情页，并在目录树中高亮节点
   - 使用 Ant Design `AutoComplete` + debounce 300ms

4. **目录树区域**：根据图标栏当前选中视角切换内容（Step 4 实现）

5. **详情区域**：`<Outlet />` 承接子路由（Step 5 实现）

**验收**：四栏布局正确渲染，图标栏切换视角无跳动

---

### Step 4 — 目录树

**两种视角的树结构**：

| 视角 | 层级 |
|------|------|
| 产品视角 | ProductLine → Application → Feature → Page |
| 研发视角 | Domain → Service（API/Table/CodePath 在详情页展开，不在树中） |

**任务列表**：

1. `AssetTree` 组件：基于 Ant Design `Tree` 组件，懒加载（点击展开时才请求子节点）

2. 数据接口映射：
   - 产品视角根节点：`GET /api/v1/product-lines`
   - 展开 ProductLine：`GET /api/v1/applications?productLineId=xxx`
   - 展开 Application：`GET /api/v1/features?applicationId=xxx` + `GET /api/v1/pages?applicationId=xxx`（Page 作为 Feature 的兄弟节点显示）
   - 研发视角根节点：`GET /api/v1/domains`
   - 展开 Domain：`GET /api/v1/services?domainId=xxx`

3. 右键菜单（`onRightClick`）：
   - **新建子节点**（如 ProductLine 右键 → 新建 Application）→ 弹出轻量创建弹窗
   - **重命名**（弹出 Input，失焦保存）
   - **删除**（二次确认 Popconfirm，需 MAINTAINER 权限）
   - **导入接口**（Service 节点专属 → 打开 Swagger 导入向导，Step 6 实现）

4. 轻量创建弹窗（`QuickCreateModal`）：
   - 仅含「名称」+ 「描述」两个字段
   - 提交后调创建接口，成功后目录树刷新，自动打开新建节点的详情页
   - 由 `useCreateStore` 控制弹窗显示状态

5. 节点图标：按实体类型显示对应 Ant Design Icon；当前打开的详情页节点高亮

6. 搜索框（目录树顶部）：过滤当前视角内节点（前端过滤，不发请求）

**验收**：
- 产品视角/研发视角目录树正确展示层级
- 右键新建成功，树自动刷新
- 软删除后节点从树中消失

---

### Step 5 — 详情页框架（三标签）

**标签结构**（来自设计文档）：
```
[ 详情 ] [ 关系图 ] [ Skill 导出 ]
```

#### 5.1 详情标签

**任务列表**：

1. `DetailTab` 组件：左右两栏布局
   - 左栏：基本信息（名称、描述、类型特有字段）
   - 右栏：跨视角关联（Feature ↔ API，手动标注关联关系）
   - 底部：「技术约束」（只读展示，来自代码注释自动提炼）+ 「实现笔记」（可编辑 Markdown）

2. **显式编辑模式**：默认只读；点击「编辑」按钮进入编辑态（所有字段变 Input/Textarea）；「保存」调 `PATCH` 接口；「取消」恢复原值

3. **实现笔记（TechDoc）编辑器**：
   - 使用 `@uiw/react-md-editor`，支持预览/编辑切换
   - `@mention` 功能：输入 `@` 触发下拉，搜索系统内资产节点（调 `/api/v1/search`）或输入外部 URL（飞书/Confluence/GitHub PR），选中后插入 `[@Name](link)` 格式

4. **关联关系面板**（右栏）：
   - 按关系类型分组显示（CALLS、READS/WRITES 等）
   - 每行：目标节点名称 + 类型图标 + 删除按钮
   - 底部「+ 添加关联」：
     - 主入口：内联搜索下拉（`AutoComplete`，连续添加多个）
     - 辅助入口：「从图谱选择」按钮 → 侧抽屉 `GraphPickerDrawer`（不遮挡详情页主体）
   - `DEPENDS_ON` 边添加时弹出「依赖原因」输入框

5. **按实体类型扩展的字段**：
   - `Api` 详情：`httpMethod` + `path` + `requestSchema`（JSON 只读展示）+ `responseSchema`
   - `Service` 详情：`repoUrl` 可点击跳转；`techConstraints` 只读
   - `DbTable` 详情：`ddl` 用 CodeMirror SQL 高亮展示（只读）

#### 5.2 关系图标签

**任务列表**：

1. `RelationGraphTab`：调 `GET /api/v1/graph/subgraph?type={entityType}&id={id}` 拿节点+边数据

2. 用 React Flow 渲染局部关系图：
   - 节点：自定义 `AssetNode` 组件，显示实体类型图标 + 名称
   - 边：有向箭头 + 关系类型标签
   - 初始布局：Dagre 自动布局（`dagre` 库）

3. 交互：
   - 单击节点 → 右侧展示节点基本信息（不跳转）
   - 双击节点 → 跳转该节点详情页
   - 「在全局图谱中查看并高亮」按钮 → 跳转 `/graph` 并传入当前节点 ID（P4 实现高亮，P3 只传参）

#### 5.3 Skill 导出标签（P3 实现预览，P5 实现生成）

**任务列表**：

1. `SkillExportTab`：调 `POST /api/v1/skill-data/collect` 展示图遍历结果清单

2. 结果清单分5层展示（可折叠面板）：
   - 业务背景（PRD、Feature）
   - 接口定义（API 列表）
   - 技术约束（Service 技术约束摘要）
   - 已知问题（TechDoc）
   - 代码路径（CodePath 列表）
   - 第3层依赖摘要（带⚠️图标）

3. 每行可勾选（控制是否包含在生成的 .md 中）

4. 「生成 Skill 文件」按钮：P3 阶段显示为禁用状态（tooltip 提示「P5 阶段启用」）

**验收**：
- 详情页三标签正确切换
- 编辑/保存流程正常
- 关系图正确渲染节点和边
- Skill 导出标签展示5层清单

---

### Step 6 — 批量导入向导

#### 6.1 Swagger 导入（API 批量导入）

**入口**：Service 节点右键菜单「导入接口」 / Service 详情页「导入接口」按钮

**三步向导**：

**Step 2-1 上传**：
- 拖拽或选择文件（Swagger 2.0 / OpenAPI 3.0 JSON/YAML）
- 或粘贴 JSON 文本（`<textarea>`）
- 调 `POST /api/v1/apis/import/swagger`（后端解析，返回接口预览列表，不保存）

**Step 2-2 预览与 Feature 分配**：
- 表格展示所有解析出的接口（`httpMethod`、`path`、`name`、`description`）
- 每行有「归属 Feature」列：`Select` 组件，搜索选择 Feature（可留空）
- 工具栏：「全选/反选」勾选框 + 「批量设置 Feature」（为选中行统一设置）
- 支持逐行独立分配不同 Feature
- 底部显示：已选 N 个 / 共 M 个

**Step 2-3 确认导入**：
- 汇总：将导入 N 个接口，归属 K 个 Feature
- 调 `POST /api/v1/apis/import/swagger/confirm` → 保存
- 成功后关闭向导，Service 详情页 API 列表刷新

#### 6.2 DDL 导入（数据表导入）

**入口**：Service 详情页「导入数据表」按钮

**两步向导**：

**Step 1**：CodeMirror SQL 编辑器，粘贴 DDL；调 `POST /api/v1/db-tables/import/ddl` 解析预览（返回表名、字段列表摘要）

**Step 2**：确认表格（含解析出的表名），点击「导入」保存；成功后 Service 详情页数据表列表刷新

#### 6.3 需求文档导入

**入口**：Feature 详情页「导入需求文档」按钮

**单步表单**：
- 飞书/Confluence 链接（URL 输入框）
- 标题（自动从 URL 提取，可编辑）
- 摘要（Textarea，手动填写）
- 「导入」→ 调 `POST /api/v1/requirements`

**验收**：
- 完整走通 Swagger 导入三步向导，接口保存到数据库
- DDL 导入成功，数据表显示在 Service 详情页
- 需求文档导入成功

---

### Step 7 — 权限控制 UI

**任务列表**：

1. `usePermission` hook：检查当前用户对某资产的权限
   ```ts
   const { canEdit, canDelete, isAdmin } = usePermission(entityType, entityId)
   ```
   内部从 `useAuthStore` 取用户信息，调 `GET /api/v1/permissions/check` 或在前端根据 groupId 推断

2. 权限控制点：
   - 无 canEdit 权限：详情页「编辑」按钮隐藏
   - 无 canDelete 权限：右键菜单「删除」选项禁用
   - isAdmin：顶部显示「管理」入口图标（跳转用户/组管理页）

3. 用户与组管理页（`/admin`，仅 SYSTEM_ADMIN 可见）：
   - 用户列表：显示所有用户、角色，支持设置 systemRole
   - 业务组列表：创建/解散组，管理组成员（邀请/移除/调整角色）

**验收**：VISITOR 登录后所有编辑按钮不可见；MAINTAINER 可正常编辑删除

---

## 交付检查清单

- [ ] `npm run build` 无 TypeScript 报错
- [ ] 飞书登录完整流程可用，刷新不丢失登录态
- [ ] 四栏布局正确，图标栏切换视角正常
- [ ] 产品视角/研发视角目录树懒加载正确
- [ ] 右键新建节点，轻量弹窗创建成功
- [ ] 详情页三标签（详情/关系图/Skill导出）均可渲染
- [ ] 编辑/保存流程正常，「技术约束」只读
- [ ] 实现笔记 @mention 可搜索系统内节点
- [ ] 关联关系面板可添加/删除关联
- [ ] 关系图标签正确渲染局部图
- [ ] Swagger 导入三步向导完整可用
- [ ] DDL 导入可用
- [ ] 权限控制点生效（无权限用户看不到编辑按钮）
- [ ] 全局搜索返回跨实体结果

---

## 下一步

P3 完成后，P4 在此基础上实现全局图谱视图（替换图标栏「全局图谱」占位页），P5 实现 Skill 导出引擎（激活「生成 Skill 文件」按钮）。
