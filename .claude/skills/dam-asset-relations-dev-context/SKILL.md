---
name: dam-asset-relations-dev-context
description: DAM 资产关系重设计项目上下文 — P2 Feature 详情页执行中，新窗口继续时加载此文件
---

# DAM 资产关系重设计 — 开发上下文

## 快速定位

- **Spec**：`docs/superpowers/specs/2026-04-16-dam-asset-relations-redesign.md`
- **视觉摘要**：`.claude/skills/dam-asset-relations-design-preview.html`（浏览器打开）
- **P1 执行计划**：`docs/superpowers/plans/2026-04-16-dam-redesign-p1-backend.md` ✅ 已完成
- **P2 执行计划**：`docs/superpowers/plans/2026-04-16-dam-redesign-p2-feature-detail.md` 🔄 执行中

---

## 整体拆分（6 个子计划）

| 计划 | 内容 | 状态 |
|------|------|------|
| **P1 Backend** | 数据迁移 + 所有新实体 CRUD + Swagger 导入端点 + 前端 types/api | ✅ 全部完成，已 commit |
| **P2 Feature Detail** | Feature 详情页三区域重构 + 关联资产树 + 功能依赖 | 🔄 Task 1-2 完成，Task 3-5 待执行 |
| **P3 Service Detail** | Service 详情页重构 + 关联功能只读区 | ⏳ 待写计划 |
| **P4 Tree + Nav** | 产品树三层（FeatureGroup）+ URL `?from=` 导航 | ⏳ 待写计划 |
| **P5 Swagger Import UI** | 前端三步导入向导（依赖 P1 Task 8 端点） | ⏳ 待写计划 |
| **P6 Skill Export** | 导出选择器 + 递归依赖树 | ⏳ 待写计划 |

---

## P2 当前执行状态（Subagent-Driven Development）

| Task | 内容 | 状态 |
|------|------|------|
| 1 | ZoneSection 三色容器组件 | ✅ 完成，两轮审查通过，已 commit |
| 2 | ProductZone（描述+需求+产品文档 CRUD） | ✅ 实现完成（autoInsertSpace 修复），**审查尚未做** |
| 3 | CrossZone（关联服务/接口/数据表 + 功能依赖树） | ⏳ 待执行 |
| 4 | DevZone（TechDoc 卡片 + 内联创建） | ⏳ 待执行 |
| 5 | FeatureDetailPage 组合 + 接入 AssetDetailPage | ⏳ 待执行 |

---

## 新窗口继续步骤

```
1. 读取本文件获取上下文
2. 对 Task 2（ProductZone）做 Spec + Code Quality 两轮审查
3. 依次执行 Task 3 → Task 4 → Task 5
4. 使用 subagent-driven-development 模式（每 Task 一个 implementer + 两轮 reviewer）
```

---

## P2 Task 2 审查要点（ProductZone）

已实现文件：
- `dam-web/src/pages/FeatureDetail/ProductZone.tsx`
- `dam-web/src/pages/FeatureDetail/__tests__/ProductZone.test.tsx`

**Spec 要求**：
- 描述字段可内联编辑（点击"编辑"→TextArea→保存/取消），保存调用 `updateFeature`
- 需求列表：`listRequirements({ featureId, size:100 })`，内联添加（Input+保存+取消），删除（软删）
- 产品文档列表：`listDocuments(featureId)`，内联添加（title+docUrl），删除
- 8 个测试覆盖空态、数据加载、表单展开、createRequirement 调用、文档渲染、描述编辑

**已知修复**：Ant Design 5 中 2 字符中文 Button 自动插入空格，用 `autoInsertSpace={false}` 修复

---

## P2 Task 3 完整规格（CrossZone）

计划文件详细代码在：`docs/superpowers/plans/2026-04-16-dam-redesign-p2-feature-detail.md` Task 3 节

关系分组规则：
- 关联服务：`outRelations.filter(r => r.targetType === 'SERVICE')` → 添加用 `CALLS`
- 关联接口：`outRelations.filter(r => r.targetType === 'API')` → 添加用 `DEFINES`
- 关联数据表：`outRelations.filter(r => r.targetType === 'DB_TABLE')` → 添加用 `READS`
- 上游依赖：`outRelations.filter(r => r.targetType === 'FEATURE' && r.relationType === 'DEPENDS_ON')`
- 下游依赖：`inRelations.filter(r => r.sourceType === 'FEATURE' && r.relationType === 'DEPENDS_ON')` → 只读

关键注意点：
- `ENTITY_COLORS` 必须从 `../../constants/entityColors` 导入（否则编译失败）
- `AssetRelation.description` 用于 DEPENDS_ON 说明文字（P1 已加入 types）
- InlineSearch：300ms 防抖，调用 `search(q)` 过滤 targetType

---

## P2 Task 4 规格（DevZone）

- `listTechDocsByFeature(featureId)` → TechDoc[]
- `createTechDoc({ title?, docUrl?, content?, featureId })` → TechDoc
- `deleteTechDoc(id)` → undefined
- `canSave = !!(title.trim() || docUrl.trim() || content.trim())` （`!!` 确保 boolean 类型）
- 卡片样式：左绿色边框（`border-left: 3px solid #10B981`）

---

## P2 Task 5 规格（FeatureDetailPage + AssetDetailPage）

**index.tsx Props**：
```tsx
interface Props {
  featureId: number
  feature: Partial<Feature>  // Partial，非 Feature
}
```

**AssetDetailPage.tsx 修改**：
- 新增 import：`import FeatureDetailPage from './FeatureDetail'` + `import type { Feature } from '../types'`
- 将 Tabs 块替换为条件渲染：FEATURE 类型用 FeatureDetailPage，其他类型保留 Tabs（detail/graph/skill，移除 TechStackTab）
- cast：`data as Partial<Feature>`

---

## 关键技术决策

- **Ant Design 5 按钮**：2 字符中文需 `autoInsertSpace={false}`（影响 getByText 测试）
- **React Query v5**：mutation 状态用 `isPending`（非 `isLoading`）
- **测试 mock 模式**：
  ```ts
  vi.mock('../../../api/assets', async () => {
    const actual = await vi.importActual('../../../api/assets')
    return { ...actual, fn: vi.fn() }
  })
  ```
- **QueryClient wrapper**：
  ```tsx
  function renderWithQC(ui) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
  }
  ```

---

## 后端启动命令

```bash
cd /c/Users/EDY/digital-asset-manager
export JAVA_HOME="/c/Users/EDY/.jdks/ms-17.0.18"
mvn spring-boot:run "-Dspring-boot.run.profiles=dev"
```

## 前端启动命令

```bash
cd /c/Users/EDY/digital-asset-manager/dam-web
npm run dev
# 访问：http://localhost:5173
```
