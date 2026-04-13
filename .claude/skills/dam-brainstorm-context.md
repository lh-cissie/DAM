---
name: 数字资产管理系统 — 头脑风暴上下文
description: 记录数字资产管理系统的设计决策和当前进度，用于在新对话窗口中恢复上下文
type: project-context
---

# 数字资产管理系统（Digital Asset Manager）

## 项目目标

构建一个公司知识资产管理平台，核心目标是：
1. 管理公司所有数字资产（需求文档、服务、接口、数据表等）并建立关联关系
2. 通过图谱遍历，为 AI 编程（Claude Code）提供**精准、聚焦**的业务上下文
3. 最终形态：开发者描述需求 → 系统自动生成对应的 Claude Code skill 文件 → AI 获得精准上下文

## 已确认的设计决策

### 技术栈
- **后端**：Spring Boot
- **前端**：React（图可视化用 React Flow 或 AntV G6）
- **主数据库**：PostgreSQL（存实体详情、用户、权限、版本历史）
- **图数据库**：Neo4j（存关联关系图谱，支持多跳查询）
- **缓存**：Redis（缓存高频图遍历结果）

### 核心架构：图谱驱动（方案A）
所有资产都是图谱节点，所有关联都是图谱的边。导出 skill = 一次图遍历。

### 用户规模与权限
- 大团队（50+人）
- 按项目/应用维度隔离
- 细粒度权限控制
- 产品角色：维护产品视角资产
- 研发角色：维护研发视角资产

## 实体模型（10种实体）

### 产品视角
| 实体 | 说明 |
|------|------|
| 产品线 ProductLine | 顶层分组，如：电商平台、商户系统 |
| 应用 Application | 如：商户小程序、客户APP、管理后台 |
| 功能模块 Feature | 如：用户注册、订单支付、商品管理 |
| 页面 Page | 如：支付确认页、订单列表页 |
| 需求文档 Requirement | PRD，关联到功能模块 |

### 研发视角
| 实体 | 说明 |
|------|------|
| 业务域 Domain | DDD概念，如：支付域、订单域、用户域 |
| 服务 Service | 微服务，如：payment-service、order-service |
| 接口 API | 如：POST /api/v1/payment/create |
| 数据表 Table | 如：payment、order、user |
| 技术文档 TechDoc | 架构文档、接口规范 |
| 代码路径 CodePath | 仓库+路径，如：payment-service/src/... |

### 关联关系（9种边）
| 起点 | 关系 | 终点 |
|------|------|------|
| 功能模块 | CALLS → | 接口 |
| 应用 | DEPENDS_ON → | 服务 |
| 页面 | CALLS → | 接口 |
| 接口 | READS/WRITES → | 数据表 |
| 服务 | OWNS → | 数据表 |
| 服务 | CALLS → | 服务 |
| 需求文档 | DEFINES → | 功能模块 |
| 服务 | MAPPED_TO → | 代码路径 |
| 技术文档 | DESCRIBES → | 服务/接口 |

## Skill 文件设计（上下文加载机制）

### 两种 Skill 文件协同工作

**1. business-index.md（全局索引，始终加载）**
- 极轻量（<500行），只含所有资产的名称、标签、摘要
- 作用：让 Claude 知道"有哪些资产"，能根据需求描述定位相关节点

**2. [feature-name].md（详细上下文，按需加载）**
- 包含：接口定义、表结构、代码路径、技术约束、业务规则
- 代码细节不直接复制（防止过时），只记录代码路径（Claude 按需读取）
- 包含从代码注释/技术文档提炼出的关键业务规则和约束

### 图遍历策略
- **第1层（必加载）**：需求文档、调用的接口、相关页面
- **第2层（按重要性）**：接口对应的表、所属服务、技术文档、代码路径
- **第3层（只加摘要）**：依赖本服务的其他服务（影响范围提示）
- **超过3层**：不加载

### 开发者使用流程（两种入口）

**入口A — Claude Code 内直接描述（日常推荐）**
1. 项目自动加载 business-index.md
2. 开发者描述需求（文字/截图）
3. Claude 读索引匹配相关节点
4. Claude 按需加载对应的详细 skill 文件
5. 开始编程

**入口B — Web 管理系统生成（正式开发前）**
1. 在 Web UI 搜索功能名 / 粘贴需求文本 / 上传截图
2. 后端用 AI 提取关键词，匹配图谱节点
3. 展示关联资产预览，开发者可手动调整
4. 一键生成 .md skill 文件，写入 .claude/skills/ 目录
5. 打开 Claude Code，skill 已自动加载

## 系统架构分层

```
使用层：Claude Code / IDE / CLI
         ↕ .md skill 文件
Skill导出引擎：入口解析器 → 图谱遍历器 → Skill渲染器
         ↕ REST API
后端层（Spring Boot）：资产管理API / 关联关系API / 权限API / 导出API
         ↕
数据层：PostgreSQL（实体）+ Neo4j（图谱）+ Redis（缓存）
         ↕
前端层（React）：资产管理界面 / 关系图谱可视化 / Skill导出界面 / 搜索探索
```

## 当前进度

- [x] 确认项目目标和核心价值
- [x] 确认技术栈
- [x] 确认实体模型（10种实体 + 9种关联关系）
- [x] 确认系统架构（图谱驱动）
- [x] 确认 Skill 文件设计（索引+详情双层）
- [x] 确认上下文加载机制（图遍历策略）
- [x] 设计 Web UI 布局（已确认两节，第三节全局图谱待补）
- [x] 确认代码同步引擎细节（方法注释提炼 + TechDoc 手动）
- [x] 确认资产维护方式（手动 + 导入并存，跨视角关联由研发建）
- [x] 设计资产维护 UI 完整 spec（见 docs/specs/2026-04-07-asset-maintenance-ui-spec.md）
- [x] 设计全局图谱视图（见 docs/specs/2026-04-07-global-graph-view-spec.md）
- [x] 设计权限模型细节（见 docs/specs/2026-04-07-permission-model-spec.md）
- [x] 设计 Skill 导出引擎的具体规则（见 docs/specs/2026-04-07-skill-export-engine-spec.md）
- [x] 完成完整设计文档（见 docs/specs/2026-04-07-complete-design-spec.md）
- [x] 编写 P1 实施计划（见 docs/superpowers/plans/p1-backend-core.md）
- [x] 编写 P2 实施计划（见 docs/superpowers/plans/p2-graph-engine.md）
- [x] 编写 P3 实施计划（见 docs/superpowers/plans/p3-frontend-core.md）
- [x] 编写 P4 实施计划（见 docs/superpowers/plans/p4-graph-view.md）
- [x] 编写 P5 实施计划（见 docs/superpowers/plans/p5-skill-engine.md）

## 实施计划拆分（已确认）

| 计划 | 内容 | 依赖 |
|------|------|------|
| P1 `backend-core` | Spring Boot骨架 + PostgreSQL实体 + 基础CRUD API + 飞书SSO + 权限模型 | 无 |
| P2 `graph-engine` | Neo4j接入 + 关联关系API + 图遍历服务 + Redis缓存 | P1 |
| P3 `frontend-core` | React骨架 + 四栏布局 + 目录树 + 详情页 + 批量导入向导 | P1 |
| P4 `graph-view` | 全局图谱视图 + 过滤面板 + 高亮 + 记忆功能 | P2、P3 |
| P5 `skill-engine` | GitHub Webhook代码同步 + Claude API Skill导出引擎 | P2 |

**依赖顺序：** P1 → P2 → P5；P1 → P3 → P4（依赖P2+P3）

**下次新窗口任务：** 加载本文件后，直接编写 P5（skill-engine）计划，保存至 `docs/superpowers/plans/p5-skill-engine.md`，不使用 writing-plans skill，不派 reviewer subagent

## 代码同步引擎（已细化）

- 代码仓库平台：**GitHub**
- 触发方式：代码 push 时 Webhook 触发，**增量扫描**（只处理本次 push 变更的文件）
- 扫描粒度：**方法级注释**（JavaDoc + 行内注释），不只是类级
- 流程：GitHub webhook → 拉取变更文件 → Claude API 扫描方法注释 → 提炼后存入资产节点
- **提炼内容**（提取）：业务规则描述、数量/时间/金额限制、异常及触发条件、幂等/重试/限流说明、TODO（已知问题）、@param 中的业务含义
- **忽略内容**：废话注释（"获取列表"）、参数类型说明、自动生成注释、日志/调试相关
- **存储位置**：对外 API 的注释 → 存到对应 API 节点；内部方法注释 → 归并到所属 Service 节点的「技术约束」字段
- **放弃**：git log 摘要（团队 commit message 规范较差，价值低）

## 资产节点字段设计（新增）

每个 Service / Feature 节点详情页包含两个代码相关字段：

| 字段 | 来源 | 维护方式 | 说明 |
|------|------|---------|------|
| 技术约束 | 代码注释自动提炼 | 只读，自动更新 | 业务规则、幂等、限流等 |
| 实现笔记（TechDoc） | 人工 | Markdown 编辑器，支持 @mention | 架构决策、历史包袱、已知问题、注意事项 |

## 资产维护方式（已确认）

### 创建方式：手动 + 导入并存
- **手动创建**：目录树右键 → 轻量弹窗填名称/描述 → 创建后进详情页补充字段和关联
- **批量导入**：
  - API：Service 详情页"导入接口"按钮，支持 Swagger JSON / Apifox 导出文件
  - Table：支持 DDL SQL 导入
  - Requirement：粘贴飞书/Confluence 链接 + 摘要

### 跨视角关联由研发建立
- Feature → API 这条边由**研发工程师**在开发完成后在详情页手动标注
- 产品经理只维护产品视角内的资产，不负责建立跨视角关联

### Service → Service 调用关系：手动标注
- order-facade CALLS outsource-attendance 这类服务间调用，不能自动识别，由研发手动在详情页建立

## Skill 文件结构（5层上下文，已细化）

生成的 .md skill 文件包含 5 层信息：

| 层 | 内容 | 来源 |
|----|------|------|
| 业务背景 | PRD摘要 + 功能描述 | Requirement + Feature 节点 |
| 接口定义 | 路径/方法/入参/出参 | API 节点 |
| 技术约束 | 幂等/限流/异常规则 | 代码注释自动提炼 |
| 已知问题 | TODO注释 + 手动记录 | 代码同步 + TechDoc |
| 代码路径 | 源文件路径列表 | CodePath 节点（Claude 直接读取源码）|

## Web UI 布局（已确认）

详细设计见：`docs/superpowers/specs/2026-04-06-web-ui-layout-design.md`

**整体结构**：四栏式（图标栏48px + 目录树220px + 详情区域 + 顶部全局搜索栏）

**图标栏**：📦产品视角 / ⚙️研发视角 / 🕸️全局图谱 / 📤Skill导出（二期）/ 👤设置

**目录树**：
- 产品视角：ProductLine → Application → Feature → Page
- 研发视角：Domain → Service（API/Table/CodePath 在详情页展开）

**详情页三标签**：
- 详情：左栏基本信息 + 右栏跨视角关联；底部含「技术约束」（只读）+ 「实现笔记」（可编辑）
- 关系图：1-2跳局部图，点击跳转，支持进入全局图谱并高亮
- Skill导出：图遍历结果清单（可勾选）→ 一键生成 .md 文件

**待补充**：全局图谱视图（第三节）

## 参考案例：「可接单时间」功能

用于验证设计的真实案例，详见 `.superpowers/brainstorm/3491-1775528790/example-partial-side.html`

- 应用：店长端、灵工端
- 域：订单域
- 服务：order-facade（前端入口）、outsource-attendance（主要逻辑）
- API：共 6 个接口（两服务各 3 个）
- 表：attendance_partial_side_with_settings（主）、..._detail（明细）
- 服务调用：order-facade CALLS outsource-attendance（手动标注）

## 跨功能依赖设计（已确认）

### 新增边类型
| 起点 | 关系 | 终点 | 说明 |
|------|------|------|------|
| 功能模块 | **DEPENDS_ON** → | 功能模块 | 跨功能业务依赖，手动标注，可加备注说明依赖原因 |

共 10 种边（原 9 种 + 1）。

### Skill 导出层级（最终版，含跨功能依赖）

| 层级 | 内容 | 展开程度 |
|------|------|---------|
| 第1层 | 自己的 PRD、API、Page | 全量 |
| 第2层 | 自己的 Table、Service、CodePath、TechDoc | 全量 |
| 第3层 | DEPENDS_ON 的其他 Feature | 只给摘要 + 关键约束 + 加载指引 |
| 截断 | 依赖的依赖（B依赖的C、E） | 不加载，防止递归爆炸 |

### 第3层摘要格式示例
```
⚠️ 依赖功能：可接单时间设置（灵工端）
  → 功能说明：灵工配置每天哪些时段可以接单
  → 关键规则：时间段有交叉即冲突；每用户每天≤3段；partial_flag=1 才参与筛选
  → 如需完整上下文：加载 /skills/partial-side.md
```

### .md 文件生成机制（已确认）
- .md skill 文件是 DAM 系统**自动生成的产物**，不需要研发手动维护
- 研发维护的是 DAM 里的节点和边（资产 + 关联关系）
- 资产更新后，点击"重新生成"或 Skill 导出引擎自动重跑
- Claude Code 按需加载：主 skill 文件 → 看到依赖摘要 → 自行决定是否加载依赖的 .md

### 跨功能上下文加载流程（以精细化派单为例）
1. Claude 加载 `fine-dispatch.md`（全量：API、表、技术约束）
2. 看到第3层：⚠️ 依赖「可接单时间设置」，含关键规则摘要
3. Claude 判断需要更多细节 → 主动加载 `partial-side.md`
4. 需要看代码细节 → 直接 Read 对应 Java 文件

## 登录与用户体系（已确认）

- **需要登录**：公司内部工具，需要身份用于权限控制、操作日志、记忆功能
- **登录方式**：飞书 OAuth SSO（员工无需额外账号，离职自动失效）

## 资产维护 UI（已确认，详见 spec）

完整设计见：`docs/specs/2026-04-07-asset-maintenance-ui-spec.md`

核心决策摘要：
- **创建**：目录树右键 → 极简弹窗（名称 + 描述）→ 创建并打开详情页
- **编辑模式**：显式编辑（点击「编辑」按钮进入，保存确认）
- **实现笔记 @mention**：支持系统内资产节点 + 外部链接（飞书/Confluence/GitHub PR）
- **关联关系添加**：搜索框为主（内联下拉，连续选多个）+ 图选择为辅（侧抽屉，不遮挡详情页）
- **DEPENDS_ON 边**：添加时可填依赖原因备注
- **批量导入（Swagger）**：Step2 预览页支持逐行分配 Feature，可选、可批量应用、不同行可选不同 Feature
- **Service 右键**：目录树右键 + 详情页按钮两个入口

## 全局图谱视图（已确认，详见 spec）

完整设计见：`docs/specs/2026-04-07-global-graph-view-spec.md`

核心决策摘要：
- **核心场景**：A) 排查影响范围（谁依赖我）B) 理解功能全貌（展开关联图）
- **默认范围**：首次进入显示范围选择器；再次进入恢复上次记忆状态
- **记忆功能**：绑定飞书 user_id，保存范围/布局/位置/缩放/过滤状态
- **布局**：层级布局 + 力导向布局，支持切换（平滑过渡动画）
- **节点交互**：单击 = 右侧预览面板；双击 = 跳转详情页
- **高亮**：右键节点可高亮上游（橙）/ 下游（蓝），无关节点半透明
- **容器节点**：ProductLine/Domain/Application 为虚线框，可折叠

## 权限模型（已确认，详见 spec）

完整设计见：`docs/specs/2026-04-07-permission-model-spec.md`

核心决策摘要：
- **登录**：飞书 OAuth SSO，首次登录默认访客
- **组织**：一套业务组（不区分产品/研发），按业务方向划分（订单组、用户组等）
- **查看**：全公司默认可见所有资产
- **编辑**：需归属对应业务组；一人可同时归属多个组
- **组内级别**：维护者（全权）/ 协作者（可编辑不可删除）
- **不按实体类型限制**：组内成员可编辑本组产品+研发两个视角的所有资产
- **跨组协作**：维护者邀请，飞书通知，接受即生效
- **系统管理员**：管理所有用户、创建/解散组、查看操作日志

## Skill 导出引擎（已确认，详见 spec）

完整设计见：`docs/specs/2026-04-07-skill-export-engine-spec.md`

核心决策摘要：
- **入口B 输入形式**：纯文字 + 需求文档片段 + 截图（Vision）+ 混合，全部支持
- **AI 匹配**：系统 prompt 注入 business-index.md，Claude API 提取关键词并返回匹配节点+置信度（>0.6 才展示）
- **预览调整**：逐个勾选/取消 + 手动追加搜索，用户可完全自定义最终包含的节点
- **文件写入**：写入目标项目 `.claude/skills/` 目录，按主 Feature 英文名命名
- **代码路径**：只写路径，不内嵌代码（防止过时，Claude 按需 Read 源文件）
- **入口A**：CLAUDE.md 自动加载 business-index.md，Claude 自主判断是否加载依赖 skill 文件

## 待讨论问题
- 无。所有核心设计已完成，下一步：整理完整 spec 文档 + 编写实施计划
