# DAM UX 重设计 — 设计文档

> 创建日期：2026-04-20
> 状态：已批准，进入实施阶段

## 概述

对 DAM（Digital Asset Manager）7 个 UX 痛点进行重新设计，覆盖产品视角/研发视角的导航体验、核心详情页布局、全局图谱可视化和 Skill 中心界面。

---

## 功能 1：Requirement 卡片增强 + 从树移除

### 问题
- REQUIREMENT 作为树叶子节点，点进去的通用详情页几乎是空的
- ProductZone 只展示 title，忽略后端已有的 content/sourceUrl 字段
- 缺少状态和优先级管理

### 决策：方案 A — 从树移除，Feature 内联卡片式管理

### 后端变更
- Flyway v8 迁移：`requirements` 表新增
  - `status VARCHAR(20) NOT NULL DEFAULT 'TODO'`（枚举：TODO / IN_PROGRESS / DONE）
  - `priority VARCHAR(4) NOT NULL DEFAULT 'P1'`（枚举：P0 / P1 / P2）
- `Requirement.java` / DTO / Controller / Service 同步支持两字段

### 前端变更
- `AssetTree.tsx`：REQUIREMENT 类型 handleSelect 直接 return，不导航
- `ProductZone.tsx`：需求列表重构为 2列卡片网格
  - 每卡：优先级色标（P0=红/P1=橙/P2=灰）+ 状态内联 Select（即时 PATCH）+ 标题 + sourceUrl 外链图标 + content 展开编辑（失焦自动保存）
  - 左上角常驻 Checkbox（批量删除用）
  - 新建表单新增优先级 Select（默认 P1）

---

## 功能 2：批量删除

### 问题
- 资产树只有右键菜单逐条删除，效率低
- 详情页列表（需求/API/数据表）只有单条删除图标

### 决策：两场景均采用方案 A

### 资产树批量删除
- 工具栏"批量操作"按钮 → Tree 启用 checkable
- 底部固定浮层：已选 N 项 + 删除选中(red) + 取消
- Modal.confirm → 按 entityType 分组并行删除 → 退出多选模式

### 详情页列表批量删除
- 常驻 Checkbox 列 + 全选 Checkbox
- 有勾选时标题行出现"删除选中(N)"按钮
- Modal.confirm → 并行删除 → 乐观更新

---

## 功能 3：全局图谱优化

### 问题
- 黑色背景 + 圆形节点，视觉粗糙
- 节点标签截断，可读性差
- 连线无法区分关系类型
- 启动弹窗体验突兀

### 决策：方案 A — 深色背景保留，精细化节点和交互

### 变更
- 节点：圆角矩形（180×56px），左侧实体类型色条（4px）+ 图标 + 完整名称
- 连线：DEPENDS_ON 粗实线橙色 / CALLS 中等蓝色 / 其他细虚线灰色
- 取消启动弹窗 → 左侧常驻筛选面板（产品线/业务域/实体类型，前端过滤）
- 右下角 minimap
- 双击节点跳转详情页

---

## 功能 4：Skill 中心重构

### 问题
- 左侧深色 vs 右侧浅灰，视觉割裂
- 初始状态右侧大面积空白，空洞感强
- 核心作用不直观

### Skill 中心定位
> 开发者描述需求 → AI 找到对应 Feature → 导出该 Feature 完整技术上下文（API/表/代码路径）→ 交给 AI Coding Agent 使用

### 决策：方案 A — 统一浅色背景两栏布局

### 变更
- 整体换浅色背景 `#F5F7FA`，与主站统一
- 两栏 40/60：
  - 左栏：引导说明 + 输入框+截图粘贴区（合并）+ 匹配结果卡片列表（Checkbox 多选，逐条浮现动画）
  - 右栏：选中 Feature 后即时预览（无需额外点击），多 Feature 时 Tab 切换，底部单导出/批量 ZIP 导出

---

## 功能 5：Service 详情页 Tab 化

### 问题
- 内容一多，页面变成很长的滚动列表
- 关联功能只显示 `#ID`，无法识别具体功能名称
- API 行内 chips 数量多时溢出

### 决策：方案 A — 4 Tab 分区 + 表格布局

### 变更
- 4 个 Tab：接口(N) / 数据表(N) / 技术实现(N) / 关联功能(N)
- 接口 Tab：表格（Method/路径/名称/关联表数），行展开管理关联数据表（搜索+READ/WRITE标注）
- 数据表 Tab：表格（表名/调用接口数），行展开查看调用接口列表
- 技术实现 Tab：保持现有卡片列表
- 关联功能 Tab：显示完整 Feature 名称 + 关系类型，可点击跳转

---

## 功能 6：API 详情页简化

### 问题
- API 详情页关联关系在右侧边栏，操作困难
- 关联数据表需要在这里管理，但体验很差

### 决策：方案 B — 关联管理内化到 Service 详情页

### 变更
- API 独立页保留基本信息内联编辑（名称/描述/Method/路径/技术约束）
- 移除右侧关联关系侧边栏
- 页面底部新增「所属服务」卡片 + 「在 Service 页管理关联 →」跳转链接
- 关联数据表的管理完全在 Service 接口 Tab 展开行内完成
- `AssetDetailPage.tsx` 中 API 类型走新建的 `ApiDetailPage`

---

## 功能 7：父级实体页子资产列表

### 问题
- 点击 DOMAIN 进入详情页后，无法继续向下进入 SERVICE，只能回到树重新点
- APPLICATION 同理，无法直接进入 FEATURE_GROUP / FEATURE
- 整个导航依赖树作为唯一入口

### 决策：父级实体页新增子资产列表

### 受影响页面

| 页面 | 新增子列表 |
|------|-----------|
| PRODUCT_LINE 详情页 | 应用列表（子 APPLICATION） |
| APPLICATION 详情页 | 功能组列表（子 FEATURE_GROUP） |
| DOMAIN 详情页 | 服务列表（子 SERVICE） |

### 通用规则
- ≤6 个：卡片网格（2列），显示图标+名称+描述摘要，点击跳转
- \>6 个：自动切换紧凑表格（antd `size="small"`）
- 右上角「+ 新建」按钮触发对应 QuickCreateModal（传入 parentId）

---

## 实施优先级

| 优先级 | 计划 | 功能 | 理由 |
|--------|------|------|------|
| P0 | Plan A | 功能 5+6+7 | 解决导航断链，最高频使用路径 |
| P1 | Plan B | 功能 1+2 | 核心数据增强，使用频率高 |
| P2 | Plan C | 功能 3+4 | 视觉优化，可独立迭代 |

---

## 明确排除

- 不新增后端关系类型
- 不修改 Swagger 导入流程
- 不变更数据库主体结构（仅 requirements 表加两列）
- DB_TABLE、TECH_DOC 独立详情页不在本次范围内
