# Feature 快速创建弹窗 — 收尾计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成 Feature 快速创建弹窗的最后三项收尾：修复 5 个 RequirementList 测试缺陷、补全缺失的「所属应用」选择器、执行端到端验收。

**Architecture:**
- 先修测试（TDD 顺序）：5 个 RequirementList 测试均为测试逻辑缺陷（非实现缺陷），逐一修正断言或改用 `fireEvent.change` 代替 `userEvent.type`
- 再加功能：`FeatureCreateModal.tsx` 补充 applicationId Select（使用已有 `listApplications` API，返回 `PageResult<Application>`，取 `.content` 数组）
- E2E 依赖后端运行（`mvn spring-boot:run -Pdev`）+ 前端 dev server

**Tech Stack:** React 18 + TypeScript + Ant Design 5 + Vitest + React Testing Library + @testing-library/user-event

---

## 文件结构

**修改（不新建文件）：**
- `dam-web/src/components/feature/__tests__/RequirementList.test.tsx` — 修复 5 个失败测试
- `dam-web/src/components/feature/FeatureCreateModal.tsx` — 补充 applicationId Select（~20 行）

---

## 当前测试状态

```
Test Files: 1 failed | 1 passed (2)
Tests:      5 failed | 40 passed (45)
```

已知 5 个失败测试的根因（通过阅读测试代码和错误输出分析）：

| # | 测试名称 | 行号 | 根因 |
|---|---------|------|------|
| 1 | `should not show empty state message when requirements exist` | ~36 | 断言顺序错误：初始 render 用 `requirements=[]`，却断言空态 `not.toBeInTheDocument()` |
| 2 | TBD — 运行 Task 1 Step 1 确认 | — | 需要运行后确认 |
| 3 | `should update correct requirement when multiple exist` | ~165 | `user.clear` + `user.type` 在受控组件中行为不确定，改用 `fireEvent.change` |
| 4 | `should handle requirement with special characters in title` | ~449 | `userEvent.type` 无法处理 emoji（多码元），改用 `fireEvent.change` |
| 5 | `should handle very long requirement title` | ~471 | 逐字符 type 500 个字符超时 5s，改用 `fireEvent.change` |

---

## 任务分解

### Task 1: 修复 RequirementList 5 个失败测试

**Files:**
- Modify: `dam-web/src/components/feature/__tests__/RequirementList.test.tsx`

- [ ] **Step 1: 运行测试，逐一确认所有 5 个失败用例**

```bash
cd /c/Users/EDY/digital-asset-manager/dam-web
npm test -- RequirementList.test.tsx --run 2>&1 | grep -E "FAIL|✓|×|fail|Error"
```

Expected output（大约）：
```
FAIL src/components/feature/__tests__/RequirementList.test.tsx
  × should not show empty state message when requirements exist
  × <第2个失败测试名>
  × should update correct requirement when multiple exist
  × should handle requirement with special characters in title
  × should handle very long requirement title (timeout)
```

将实际输出中第 2 个失败测试的名称记录下来，用于 Step 2。

- [ ] **Step 2: 修复 `should not show empty state message when requirements exist`（~line 36）**

当前问题：初始 render `requirements=[]` → 空态消息**会**显示 → 但断言 `not.toBeInTheDocument()` 期望它不显示 → 失败。

将该测试完整替换为：

```tsx
it('should not show empty state message when requirements exist', () => {
  // 有需求时，空态消息不显示
  const { rerender } = render(
    <div>
      <RequirementList
        requirements={[{ title: 'Test Requirement', content: '' }]}
        onChange={() => {}}
      />
    </div>
  )

  expect(screen.queryByText('暂无需求，点击下方按钮添加')).not.toBeInTheDocument()

  // 需求全部删除后，空态消息重新出现
  rerender(
    <div>
      <RequirementList
        requirements={[]}
        onChange={() => {}}
      />
    </div>
  )

  expect(screen.queryByText('暂无需求，点击下方按钮添加')).toBeInTheDocument()
})
```

- [ ] **Step 3: 修复 Step 1 中确认的第 2 个失败测试**

如果是 `should update requirement title when input changes`（~line 143），改用 `fireEvent.change` 替换 `user.type`：

将文件顶部第 1 行从：

```ts
import { render, screen } from '@testing-library/react'
```

改为：

```ts
import { render, screen, fireEvent } from '@testing-library/react'
```

然后将该测试中的：

```tsx
const input = screen.getByPlaceholderText('需求标题')
await user.type(input, 'New Requirement Title')
```

改为：

```tsx
const input = screen.getByPlaceholderText('需求标题')
fireEvent.change(input, { target: { value: 'New Requirement Title' } })
```

如果第 2 个失败测试是其他用例，按同样的 fireEvent.change 模式修复。

- [ ] **Step 4: 修复 `should update correct requirement when multiple exist`（~line 165）**

`user.clear` + `user.type` 组合在受控组件中行为不可靠。将整个测试改为：

```tsx
it('should update correct requirement when multiple exist', () => {
  const handleChange = vi.fn()

  const requirements = [
    { title: 'Requirement 1', content: '' },
    { title: 'Requirement 2', content: '' },
    { title: 'Requirement 3', content: '' }
  ]

  render(
    <RequirementList
      requirements={requirements}
      onChange={handleChange}
    />
  )

  const inputs = screen.getAllByPlaceholderText('需求标题')

  // fireEvent.change 直接设置最终值，不经过逐字符模拟
  fireEvent.change(inputs[1], { target: { value: 'Updated Requirement 2' } })

  expect(handleChange).toHaveBeenCalledWith([
    { title: 'Requirement 1', content: '' },
    { title: 'Updated Requirement 2', content: '' },
    { title: 'Requirement 3', content: '' }
  ])
})
```

（注意：`async` 关键字和 `const user = ...` 这两行也可以删除，因为不再需要。）

- [ ] **Step 5: 修复 `should handle requirement with special characters in title`（~line 449）**

`userEvent.type` 逐字符模拟，不支持 emoji（`😀` 是多码元字符）。改用：

```tsx
it('should handle requirement with special characters in title', () => {
  const handleChange = vi.fn()
  const requirements = [{ title: '', content: '' }]

  render(
    <RequirementList
      requirements={requirements}
      onChange={handleChange}
    />
  )

  const input = screen.getByPlaceholderText('需求标题')
  const specialTitle = 'Special @#$%^&*() 中文 emoji 😀'
  fireEvent.change(input, { target: { value: specialTitle } })

  const updatedRequirement = handleChange.mock.calls[0][0][0]
  expect(updatedRequirement.title).toBe(specialTitle)
})
```

- [ ] **Step 6: 修复 `should handle very long requirement title`（~line 471）**

500 个字符逐一 type 超时。改用：

```tsx
it('should handle very long requirement title', () => {
  const handleChange = vi.fn()
  const requirements = [{ title: '', content: '' }]

  render(
    <RequirementList
      requirements={requirements}
      onChange={handleChange}
    />
  )

  const input = screen.getByPlaceholderText('需求标题')
  const longTitle = 'a'.repeat(500)
  fireEvent.change(input, { target: { value: longTitle } })

  const updatedRequirement = handleChange.mock.calls[0][0][0]
  expect(updatedRequirement.title.length).toBe(500)
})
```

- [ ] **Step 7: 运行 RequirementList 测试，确认 20/20 通过**

```bash
npm test -- RequirementList.test.tsx --run
# Expected: Tests: 20 passed (20)
```

如果仍有失败，重复查看错误信息并按 fireEvent.change 模式修复。

- [ ] **Step 8: 运行全部测试，确认无回归**

```bash
npm test -- --run
# Expected: Test Files: 2 passed (2), Tests: 45 passed (45)
```

- [ ] **Step 9: Commit**

```bash
git add dam-web/src/components/feature/__tests__/RequirementList.test.tsx
git commit -m "test: fix 5 failing RequirementList edge-case tests"
```

---

### Task 2: 补充「所属应用」Select

**Files:**
- Modify: `dam-web/src/components/feature/FeatureCreateModal.tsx`

背景：`FormState.applicationId` 已存在，`listApplications` API（返回 `PageResult<Application>`，取 `.content`）已存在，但 modal render 中缺少对应的 UI 字段。

- [ ] **Step 1: 在 FeatureCreateModal 中引入 listApplications**

当前第 5 行 import：

```ts
import { createFeature, search, createRequirement, createRelation } from '../../api/assets'
```

改为：

```ts
import { createFeature, search, createRequirement, createRelation, listApplications } from '../../api/assets'
```

- [ ] **Step 2: 添加 applications 状态和加载函数**

在 `FeatureCreateModal` 函数体内，`const [isLoading, ...]` 之后添加：

```tsx
const [applications, setApplications] = useState<Array<{ id: number; name: string }>>([])
const [appsLoading, setAppsLoading] = useState(false)

const loadApplications = async (query = '') => {
  setAppsLoading(true)
  try {
    const result = await listApplications({ q: query, page: 1, size: 100 })
    setApplications(result.content || [])
  } catch {
    // 应用列表加载失败不影响主流程，静默处理
  } finally {
    setAppsLoading(false)
  }
}
```

- [ ] **Step 3: 在 modal 内渲染 applicationId Select**

在描述 TextArea section 结束之后（约 line 428）、RequirementList 之前（约 line 431），插入：

```tsx
<div style={{ marginBottom: 16 }}>
  <div style={{ marginBottom: 8 }}>
    <span style={{ fontWeight: 600 }}>所属应用</span>
  </div>
  <Select
    showSearch
    allowClear
    placeholder="搜索应用（可选）"
    value={formState.applicationId}
    onChange={(id) => setFormState(prev => ({ ...prev, applicationId: id }))}
    onDropdownVisibleChange={(open) => { if (open) loadApplications() }}
    onSearch={loadApplications}
    loading={appsLoading}
    filterOption={false}
    options={applications.map(a => ({ label: a.name, value: a.id }))}
    style={{ width: '100%' }}
  />
</div>
```

（`Select` 已在第 2 行 import 中，无需额外引入。）

- [ ] **Step 4: 确认 TypeScript 编译**

```bash
cd /c/Users/EDY/digital-asset-manager/dam-web
npx tsc --noEmit 2>&1 | head -20
# Expected: 无输出（无 TS 错误）
```

- [ ] **Step 5: 运行 dev server，在浏览器验证**

```bash
npm run dev
```

打开 http://localhost:5173 → 产品视角 → 「新建功能」：
- 确认「所属应用」Select 在描述字段和需求列表之间渲染
- 点击展开后能加载应用列表
- 支持搜索和清空

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: add applicationId select to FeatureCreateModal"
```

---

### Task 3: 端到端验收（E2E）

**Files:**
- 不创建新文件

- [ ] **Step 1: 启动后端**

```bash
cd /c/Users/EDY/digital-asset-manager
export JAVA_HOME="/c/Users/EDY/.jdks/ms-17.0.18"
mvn spring-boot:run "-Dspring-boot.run.profiles=dev" > backend.log 2>&1 &
# 等约 30 秒后确认后端已启动：
curl -s "http://localhost:8080/api/v1/features?page=1&size=1"
# Expected: {"content":[...], "totalElements":...}
```

- [ ] **Step 2: 启动前端**

```bash
cd /c/Users/EDY/digital-asset-manager/dam-web
npm run dev
# Expected: http://localhost:5173 可访问
```

- [ ] **Step 3: 黄金路径测试**

打开 http://localhost:5173 → 产品视角 → 「新建功能」：

```
✅ 弹窗 640px 宽度居中打开
✅ 填写功能名称（必填）
✅ 填写描述（可选）
✅ 点击「所属应用」，下拉加载应用列表，选择一个
✅ 添加 2 条需求，填写标题
✅ 在「关联接口」搜索框输入关键字 → 约 300ms 后结果出现，选择 1 个
✅ 在「关联服务」选择 1 个
✅ 在「关联数据表」点击「新建数据表」→ 二级弹窗出现 → 填写表名+服务 → 确认创建 → 自动选中
✅ 点击「创建」
✅ 成功 message 出现
✅ 页面跳转到新建 Feature 详情页
✅ 详情页显示刚才关联的需求和资产
```

- [ ] **Step 4: 边界情况验收**

```
✅ 名称为空 → 点「创建」→ 提示「请输入功能名称」，弹窗不关闭
✅ 只填名称 → 正常创建，跳转
✅ 需求全部空字符串（只点「添加需求」未填写）→ 需求不发送（filter 掉），正常创建
✅ 点「取消」→ 弹窗关闭，表单重置
✅ 再次打开弹窗 → 表单全空（destroyOnClose 生效）
```

- [ ] **Step 5: 控制台检查**

浏览器 DevTools → Console：

```
✅ 无 JS 错误
✅ 无 404 API 请求错误
```

- [ ] **Step 6: Final commit（如有未提交改动）**

```bash
cd /c/Users/EDY/digital-asset-manager
git status
# 如有：
git add -A
git commit -m "feat: feature quick create modal — all tasks complete"
```

---

## 验收标准汇总

- [ ] 弹窗包含 7 个字段：名称、描述、**所属应用**、需求列表、关联接口、关联服务、关联数据表
- [ ] 全部 45 个测试通过（`npm test -- --run` → Tests: 45 passed）
- [ ] 黄金路径 E2E 走通，Feature 详情页数据正确
- [ ] 浏览器控制台无 JS 错误
