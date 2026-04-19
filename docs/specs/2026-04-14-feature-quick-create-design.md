# Feature 快速创建 — 设计文档

**日期**: 2026-04-14  
**状态**: 待实现  
**影响范围**: 前端（ProductView、新增组件）

---

## 背景与目标

当前创建一个 Feature 并配齐需求和关联资产，需要跨越至少 3 个页面/步骤：
1. 树节点右键 → 新建特性（只有名称+描述）
2. 进入详情页 → 逐条创建需求
3. 切换到"功能地图"标签 → 配置关联接口/服务/数据表

目标：**在一个弹窗内完成 Feature 的完整初始化**，减少页面跳转和重复操作。

---

## 入口

在 `ProductView` 顶部工具栏右侧新增 `+ 新建功能` 按钮（主色调蓝，`PlusOutlined` 图标）。

- 现有树节点右键"新建特性"保持不变（轻量快速）
- 新按钮走增强版创建流程

---

## 弹窗设计

**组件名**: `FeatureCreateModal`  
**位置**: `dam-web/src/components/feature/FeatureCreateModal.tsx`（需新建目录）  
**宽度**: 640px，`destroyOnClose`，桌面端固定宽度

### 表单字段

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| 功能名称 | Input | ✅ | Feature.name |
| 描述 | TextArea | ❌ | Feature.description，3 行 |
| 所属应用 | Select + 搜索 | ❌ | Feature.applicationId，可为空（nullable FK）|
| 需求列表 | 动态列表 | ❌ | 每项只填 title，content 后端为 nullable 默认空字符串 |
| 关联接口 | MultiSelect + 搜索 + 内联新建 | ❌ | FEATURE -DESCRIBES-> API |
| 关联服务 | MultiSelect + 搜索 + 内联新建 | ❌ | FEATURE -DESCRIBES-> SERVICE |
| 关联数据表 | MultiSelect + 搜索 + 内联新建 | ❌ | FEATURE -DESCRIBES-> DB_TABLE |

### 需求列表

- 点击 `+ 添加需求` 追加一行 Input
- 每行右侧有 `×` 删除按钮
- 发送字段：`{ featureId, title, content: '' }`
- Requirement 其他字段（sourceUrl 等）均为 nullable，不在本弹窗填写

### 关联资产选择器

三个选择器（接口/服务/数据表）统一模式：

1. **搜索已有**：`mode="multiple"`，`showSearch`，300ms 防抖，调用 `GET /api/v1/search?q=xxx` 并按 entityType 过滤结果
2. **内联新建（立即执行）**：通过 `dropdownRender` 在下拉底部注入"+ 新建 xxx"入口

> **重要**：内联新建在用户点击"确认新建"时**立即调用后端 API 创建资产**，不等主表单提交。成功后返回新资产 ID，自动加入已选列表。

#### 内联新建字段与 POST body

| 资产类型 | 弹窗内填写字段 | POST body |
|----------|--------------|-----------|
| 接口 (API) | httpMethod（GET/POST/PUT/DELETE）+ path + 归属服务（搜索选已有 Service）| `{ httpMethod, path, serviceId, name: path }` |
| 服务 (SERVICE) | name | `{ name }` （domainId nullable，不填）|
| 数据表 (DB_TABLE) | name + 归属服务（搜索选已有 Service）| `{ name, serviceId }` |

- 归属服务（serviceId）字段只支持从已有 Service 中搜索选择，**不支持嵌套内联新建**
- 内联新建在用户点击"确认新建"时**立即调用后端 API**，成功后将新 ID 加入主表单已选列表

---

## 关联关系类型

快速创建弹窗中，三类关联均使用 `DESCRIBES` 关系类型，与"功能地图"标签的"核心关联"语义一致：

| targetType | relationType | 语义 |
|------------|-------------|------|
| API        | DESCRIBES   | 该功能涉及的核心接口 |
| SERVICE    | DESCRIBES   | 该功能关联的核心服务 |
| DB_TABLE   | DESCRIBES   | 该功能关联的核心数据表 |

上游/下游服务（DEPENDS_ON / CALLS）不在本弹窗覆盖范围，由功能地图标签处理。

---

## 提交流程

```
[用户点击"创建功能"]  → 按钮进入 loading 状态，禁用表单
    │
    ▼
1. 校验：功能名称不为空
   失败 → 高亮错误，按钮恢复，弹窗保持，不发请求
    │
    ▼
2. POST /api/v1/features
   body: { name, description, applicationId /* nullable，可不传 */ }
   失败 → message.error("创建功能失败")，按钮恢复，弹窗保持打开
   成功 → 获得 featureId
    │
    ▼
3. Promise.allSettled([
     ...requirementTitles.map(title =>
       POST /api/v1/requirements { featureId, title, content: '' }
       // content 后端为 TEXT 可为空字符串，非 NOT NULL
     ),
     ...selectedAssets.map(({ targetType, targetId }) =>
       POST /api/v1/relations {
         sourceType: 'FEATURE',
         sourceId: featureId,
         relationType: 'DESCRIBES',
         targetType,   // 'API' | 'SERVICE' | 'DB_TABLE'
         targetId
       }
     )
   ])
    │
    ├── 全部成功
    │     message.success("功能创建成功")
    │     → 弹窗关闭（onClose）
    │     → onCreated(featureId)  ← 父组件在此处执行 navigate('/assets/feature/{id}')
    │
    └── 部分失败
          failCount = 失败条目数
          message.warning(`功能已创建，${failCount} 条关联未能保存，可在详情页补充`)
          → 弹窗关闭（onClose）
          → onCreated(featureId)  ← 父组件导航到详情页（不弹额外对话框）

注：
- 步骤 3 所有请求均依赖 featureId（步骤 2 产出），互相无依赖 → 可并行
- 内联新建的资产在用户点击"确认新建"时已立即创建，此时已有 ID
- 需求排序不持久化，后端按插入顺序存储，本期不需要 sortOrder 字段
```

### onCreated / onClose 顺序

```
allSettled 完成
  → message（toast，非阻塞）
  → onClose()       // 弹窗关闭
  → onCreated(featureId)  // 父组件 navigate
```

导航在弹窗关闭后立即发生，无需用户额外确认。

---

## 组件结构

```
dam-web/src/components/feature/          ← 新建目录
└── FeatureCreateModal.tsx               ← 主弹窗（~350 行）
    内部子组件（不单独抽文件）：
    ├── RequirementList                  ← 需求动态列表
    └── AssetSelectWithCreate            ← 搜索+内联新建选择器
                                           （接口/服务/数据表各实例化一次）
```

`ProductView.tsx` 改动：
- 新增 `showCreateModal` state（boolean）
- 顶部工具栏加 `+ 新建功能` 按钮
- 挂载 `<FeatureCreateModal>`，传入当前选中应用 ID 作为 `defaultApplicationId`

### Props

```ts
interface FeatureCreateModalProps {
  open: boolean
  defaultApplicationId?: number   // 当前选中应用自动回填，用户可修改
  onClose: () => void
  onCreated: (featureId: number) => void  // allSettled 后触发
}
```

---

## 不在本次范围内

- 编辑现有 Feature 的一站式界面（复用功能地图标签）
- 批量创建 Feature
- PAGE、DOMAIN 等其他资产类型的增强创建
- 移动端适配
