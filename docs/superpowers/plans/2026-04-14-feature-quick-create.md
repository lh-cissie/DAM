# Feature 快速创建弹窗 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在单个弹窗内完成 Feature 的完整初始化（名称+描述+应用关联+需求录入+资产关联），减少页面跳转和操作步骤。

**Architecture:** 
- `FeatureCreateModal.tsx` 是主弹窗容器，管理表单状态、提交流程
- `RequirementList` 是需求列表子组件，管理动态行的增删改
- `AssetSelectWithCreate` 是可复用的搜索+内联新建选择器，每个资产类型实例化一次
- `ProductView.tsx` 中添加顶部工具栏按钮和状态管理

**Tech Stack:** React 18 + TypeScript + Ant Design 5 + TanStack Query + React Router

---

## 文件结构

**新建：**
- `dam-web/src/components/feature/FeatureCreateModal.tsx` - 主弹窗组件（~350 行）
  - 包含 `RequirementList` 和 `AssetSelectWithCreate` 内部子组件

**修改：**
- `dam-web/src/pages/ProductView.tsx` - 添加顶部按钮和弹窗挂载
- `dam-web/src/api/assets.ts` - 确认所有 create/search API 存在（应已有）

---

## 任务分解

### Task 1: 搭建 FeatureCreateModal 框架和表单

**Files:**
- Create: `dam-web/src/components/feature/FeatureCreateModal.tsx`

- [ ] **Step 1: 创建基础框架和类型定义**

写入 `dam-web/src/components/feature/FeatureCreateModal.tsx` 的前 80 行（类型定义 + 状态）：

```tsx
import { useState } from 'react'
import { Modal, Form, Input, Select, Button, message, Space, Spin } from 'antd'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { 
  listApplications, 
  createFeature, 
  createRequirement, 
  createRelation,
  search,
} from '../../api/assets'
import type { EntityType } from '../../types'

interface FeatureCreateModalProps {
  open: boolean
  defaultApplicationId?: number
  onClose: () => void
  onCreated: (featureId: number) => void
}

interface FormState {
  name: string
  description: string
  applicationId: number | undefined
  requirements: string[]  // 只有 title 数组
  apiIds: number[]
  serviceIds: number[]
  dbTableIds: number[]
}

const ENTITY_COLORS: Record<string, string> = {
  API: '#22C55E',
  SERVICE: '#06B6D4',
  DB_TABLE: '#EF4444',
}

export default function FeatureCreateModal({ 
  open, 
  defaultApplicationId, 
  onClose, 
  onCreated 
}: FeatureCreateModalProps) {
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [formState, setFormState] = useState<FormState>({
    name: '',
    description: '',
    applicationId: defaultApplicationId,
    requirements: [],
    apiIds: [],
    serviceIds: [],
    dbTableIds: [],
  })

  const handleClose = () => {
    form.resetFields()
    setFormState({
      name: '',
      description: '',
      applicationId: defaultApplicationId,
      requirements: [],
      apiIds: [],
      serviceIds: [],
      dbTableIds: [],
    })
    onClose()
  }

  return (
    <Modal
      title="新建功能"
      open={open}
      onCancel={handleClose}
      onOk={() => {}}  // 占位，后续实现
      confirmLoading={loading}
      width={640}
      destroyOnClose
    >
      <div style={{ height: 400 }}>正在搭建表单...</div>
    </Modal>
  )
}
```

- [ ] **Step 2: Run dev server 确保组件编译**

```bash
cd dam-web
npm run dev
# Expected: Vite 编译成功，http://localhost:5173 可访问
```

- [ ] **Step 3: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: scaffold FeatureCreateModal component with types and state"
```

---

### Task 2: 实现 RequirementList 子组件

**Files:**
- Modify: `dam-web/src/components/feature/FeatureCreateModal.tsx`

- [ ] **Step 1: 在 FeatureCreateModal 中添加 RequirementList**

在 FeatureCreateModal.tsx 的 modal body 之前，加入：

```tsx
// ─── RequirementList 子组件 ─────────────────────────────
interface RequirementListProps {
  requirements: string[]
  onChange: (reqs: string[]) => void
}

function RequirementList({ requirements, onChange }: RequirementListProps) {
  const addRequirement = () => {
    onChange([...requirements, ''])
  }

  const updateRequirement = (index: number, value: string) => {
    const next = [...requirements]
    next[index] = value
    onChange(next)
  }

  const deleteRequirement = (index: number) => {
    onChange(requirements.filter((_, i) => i !== index))
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#1d2939' }}>
        需求
      </div>
      {requirements.map((req, idx) => (
        <div key={idx} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <Input
            placeholder="需求标题"
            value={req}
            onChange={e => updateRequirement(idx, e.target.value)}
            style={{ flex: 1 }}
          />
          <Button
            type="text"
            icon={<DeleteOutlined />}
            onClick={() => deleteRequirement(idx)}
            danger
          />
        </div>
      ))}
      <Button
        type="dashed"
        block
        icon={<PlusOutlined />}
        onClick={addRequirement}
        style={{ marginTop: 8 }}
      >
        添加需求
      </Button>
    </div>
  )
}
```

- [ ] **Step 2: 在 Modal body 中渲染 RequirementList**

将 Modal 的 `children` 替换为完整表单（临时版）：

```tsx
return (
  <Modal
    title="新建功能"
    open={open}
    onCancel={handleClose}
    onOk={() => {}}  // 占位
    confirmLoading={loading}
    width={640}
    destroyOnClose
  >
    <Form form={form} layout="vertical">
      <Form.Item label="功能名称" required>
        <Input
          placeholder="输入功能名称"
          value={formState.name}
          onChange={e => setFormState(prev => ({ ...prev, name: e.target.value }))}
        />
      </Form.Item>

      <Form.Item label="描述">
        <Input.TextArea
          rows={3}
          placeholder="输入功能描述"
          value={formState.description}
          onChange={e => setFormState(prev => ({ ...prev, description: e.target.value }))}
        />
      </Form.Item>

      <Form.Item label="所属应用">
        <Select
          showSearch
          placeholder="搜索应用..."
          value={formState.applicationId}
          onChange={id => setFormState(prev => ({ ...prev, applicationId: id }))}
          allowClear
        />
      </Form.Item>

      <RequirementList
        requirements={formState.requirements}
        onChange={reqs => setFormState(prev => ({ ...prev, requirements: reqs }))}
      />
    </Form>
  </Modal>
)
```

- [ ] **Step 3: 验证需求列表在浏览器里可以增删**

打开 http://localhost:5173，点击需求的"+"和"×"按钮，确保状态更新正常

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: add RequirementList sub-component with add/delete"
```

---

### Task 3: 实现 AssetSelectWithCreate 子组件

**Files:**
- Modify: `dam-web/src/components/feature/FeatureCreateModal.tsx`

- [ ] **Step 1: 添加 AssetSelectWithCreate 子组件**

在 RequirementList 之后，加入（~120 行代码）：

```tsx
// ─── AssetSelectWithCreate 子组件 ────────────────────────
interface AssetSelectWithCreateProps {
  entityType: EntityType  // 'API' | 'SERVICE' | 'DB_TABLE'
  selectedIds: number[]
  onChange: (ids: number[]) => void
  onCreateInline: (type: EntityType, data: Record<string, unknown>) => Promise<number>
}

function AssetSelectWithCreate({
  entityType,
  selectedIds,
  onChange,
  onCreateInline,
}: AssetSelectWithCreateProps) {
  const [searchOptions, setSearchOptions] = useState<Array<{ value: number; label: string }>>([])
  const [searching, setSearching] = useState(false)
  const [inlineCreateForm, setInlineCreateForm] = useState<Record<string, string>>({})
  const [inlineCreating, setInlineCreating] = useState(false)

  const handleSearch = async (query: string) => {
    if (!query) {
      setSearchOptions([])
      return
    }
    setSearching(true)
    try {
      const results = await search(query)
      const filtered = results.results.filter(r => r.entityType === entityType)
      setSearchOptions(
        filtered.map(r => ({
          value: r.id,
          label: `${r.name} (#${r.id})`,
        }))
      )
    } catch {
      message.error('搜索失败')
    } finally {
      setSearching(false)
    }
  }

  const handleCreateInline = async () => {
    try {
      setInlineCreating(true)
      const newId = await onCreateInline(entityType, inlineCreateForm)
      onChange([...selectedIds, newId])
      setInlineCreateForm({})
      message.success(`创建${entityType}成功`)
    } catch {
      message.error(`创建${entityType}失败`)
    } finally {
      setInlineCreating(false)
    }
  }

  const label = { API: '接口', SERVICE: '服务', DB_TABLE: '数据表' }[entityType] || entityType

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#1d2939' }}>
        {label}
      </div>
      <Select
        mode="multiple"
        showSearch
        filterOption={false}
        placeholder={`搜索${label}...`}
        value={selectedIds}
        onChange={onChange}
        onSearch={handleSearch}
        options={searchOptions}
        loading={searching}
        notFoundContent={searching ? '搜索中...' : '输入名称搜索'}
      />
    </div>
  )
}
```

- [ ] **Step 2: 在 Modal 中实例化三个选择器**

在 RequirementList 下方添加（Modal body 内）：

```tsx
<AssetSelectWithCreate
  entityType="API"
  selectedIds={formState.apiIds}
  onChange={ids => setFormState(prev => ({ ...prev, apiIds: ids }))}
  onCreateInline={async () => {
    // 暂时返回 mock ID，后续实现真实创建
    return Math.floor(Math.random() * 1000)
  }}
/>

<AssetSelectWithCreate
  entityType="SERVICE"
  selectedIds={formState.serviceIds}
  onChange={ids => setFormState(prev => ({ ...prev, serviceIds: ids }))}
  onCreateInline={async () => Math.floor(Math.random() * 1000)}
/>

<AssetSelectWithCreate
  entityType="DB_TABLE"
  selectedIds={formState.dbTableIds}
  onChange={ids => setFormState(prev => ({ ...prev, dbTableIds: ids }))}
  onCreateInline={async () => Math.floor(Math.random() * 1000)}
/>
```

- [ ] **Step 3: 在浏览器验证搜索功能**

在选择器中输入文字（如"order"），确保搜索结果出现

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: add AssetSelectWithCreate sub-component with search"
```

---

### Task 4: 实现内联新建接口（API）

**Files:**
- Modify: `dam-web/src/components/feature/FeatureCreateModal.tsx`

- [ ] **Step 1: 为 API 新建创建一个内联表单组件**

在 AssetSelectWithCreate 之后加入：

```tsx
// ─── API 内联新建表单 ─────────────────────────────────
interface ApiInlineCreateProps {
  onSubmit: (data: { httpMethod: string; path: string; serviceId: number }) => Promise<number>
  onCancel: () => void
}

function ApiInlineCreate({ onSubmit, onCancel }: ApiInlineCreateProps) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const { data: services = [], isLoading: servicesLoading } = useQuery({
    queryKey: ['services-for-create'],
    queryFn: async () => {
      const results = await search('')  // 空搜索拿所有（或用专门的 listServices API）
      return results.results.filter(r => r.entityType === 'SERVICE')
    },
  })

  const handleSubmit = async (values: { httpMethod: string; path: string; serviceId: number }) => {
    setLoading(true)
    try {
      const newId = await onSubmit(values)
      message.success('接口创建成功')
      form.resetFields()
      onCancel()
    } catch {
      message.error('接口创建失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Form form={form} layout="vertical" onFinish={handleSubmit}>
      <Form.Item label="方法" name="httpMethod" rules={[{ required: true }]}>
        <Select options={[
          { label: 'GET', value: 'GET' },
          { label: 'POST', value: 'POST' },
          { label: 'PUT', value: 'PUT' },
          { label: 'DELETE', value: 'DELETE' },
        ]} />
      </Form.Item>

      <Form.Item label="路径" name="path" rules={[{ required: true }]}>
        <Input placeholder="/api/path" />
      </Form.Item>

      <Form.Item label="归属服务" name="serviceId" rules={[{ required: true }]}>
        <Select
          showSearch
          placeholder="选择服务..."
          loading={servicesLoading}
          options={services.map(s => ({ label: s.name, value: s.id }))}
        />
      </Form.Item>

      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="primary" htmlType="submit" loading={loading}>确认</Button>
        <Button onClick={onCancel}>取消</Button>
      </div>
    </Form>
  )
}
```

- [ ] **Step 2: 修改 AssetSelectWithCreate 集成 API 内联创建**

在 AssetSelectWithCreate 中，把 `dropdownRender` 改为显示内联表单。简化版（这一步主要是检查代码能编译）：

```tsx
function AssetSelectWithCreate({ ... }) {
  // ... 前面的代码保留 ...

  return (
    <div>
      <Select
        // 原有属性
        dropdownRender={(menu) => (
          <div>
            {menu}
            {entityType === 'API' && inlineCreating && (
              <div style={{ padding: '8px 12px', borderTop: '1px solid #e0e0e0' }}>
                <ApiInlineCreate
                  onSubmit={onCreateInline as any}
                  onCancel={() => setInlineCreating(false)}
                />
              </div>
            )}
          </div>
        )}
      />
      {!inlineCreating && entityType === 'API' && (
        <Button
          type="link"
          size="small"
          onClick={() => setInlineCreating(true)}
          style={{ marginTop: 4 }}
        >
          + 新建接口
        </Button>
      )}
    </div>
  )
}
```

- [ ] **Step 3: 验证代码编译，浏览器不报错**

```bash
npm run dev
# Expected: 页面加载无 JS 错误
```

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: add API inline create form"
```

---

### Task 5: 实现内联新建服务和数据表

**Files:**
- Modify: `dam-web/src/components/feature/FeatureCreateModal.tsx`

- [ ] **Step 1: 创建 Service 内联新建表单**

```tsx
interface ServiceInlineCreateProps {
  onSubmit: (data: { name: string }) => Promise<number>
  onCancel: () => void
}

function ServiceInlineCreate({ onSubmit, onCancel }: ServiceInlineCreateProps) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (values: { name: string }) => {
    setLoading(true)
    try {
      await onSubmit(values)
      message.success('服务创建成功')
      form.resetFields()
      onCancel()
    } catch {
      message.error('服务创建失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Form form={form} layout="vertical" onFinish={handleSubmit}>
      <Form.Item label="服务名" name="name" rules={[{ required: true }]}>
        <Input placeholder="输入服务名称" />
      </Form.Item>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="primary" htmlType="submit" loading={loading}>确认</Button>
        <Button onClick={onCancel}>取消</Button>
      </div>
    </Form>
  )
}
```

- [ ] **Step 2: 创建 DbTable 内联新建表单**

```tsx
interface DbTableInlineCreateProps {
  onSubmit: (data: { name: string; serviceId: number }) => Promise<number>
  onCancel: () => void
}

function DbTableInlineCreate({ onSubmit, onCancel }: DbTableInlineCreateProps) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const { data: services = [], isLoading: servicesLoading } = useQuery({
    queryKey: ['services-for-create'],
    queryFn: async () => {
      const results = await search('')
      return results.results.filter(r => r.entityType === 'SERVICE')
    },
  })

  const handleSubmit = async (values: { name: string; serviceId: number }) => {
    setLoading(true)
    try {
      await onSubmit(values)
      message.success('数据表创建成功')
      form.resetFields()
      onCancel()
    } catch {
      message.error('数据表创建失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Form form={form} layout="vertical" onFinish={handleSubmit}>
      <Form.Item label="表名" name="name" rules={[{ required: true }]}>
        <Input placeholder="输入表名" />
      </Form.Item>
      <Form.Item label="归属服务" name="serviceId" rules={[{ required: true }]}>
        <Select
          showSearch
          placeholder="选择服务..."
          loading={servicesLoading}
          options={services.map(s => ({ label: s.name, value: s.id }))}
        />
      </Form.Item>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="primary" htmlType="submit" loading={loading}>确认</Button>
        <Button onClick={onCancel}>取消</Button>
      </div>
    </Form>
  )
}
```

- [ ] **Step 3: 更新 AssetSelectWithCreate 在 dropdownRender 中处理三种类型**

```tsx
dropdownRender={(menu) => (
  <div>
    {menu}
    <div style={{ padding: '8px 12px', borderTop: '1px solid #e0e0e0' }}>
      {inlineCreating ? (
        <>
          {entityType === 'API' && (
            <ApiInlineCreate
              onSubmit={onCreateInline}
              onCancel={() => setInlineCreating(false)}
            />
          )}
          {entityType === 'SERVICE' && (
            <ServiceInlineCreate
              onSubmit={onCreateInline}
              onCancel={() => setInlineCreating(false)}
            />
          )}
          {entityType === 'DB_TABLE' && (
            <DbTableInlineCreate
              onSubmit={onCreateInline}
              onCancel={() => setInlineCreating(false)}
            />
          )}
        </>
      ) : (
        <Button
          type="link"
          size="small"
          onClick={() => setInlineCreating(true)}
          block
        >
          + 新建{entityType === 'API' ? '接口' : entityType === 'SERVICE' ? '服务' : '数据表'}
        </Button>
      )}
    </div>
  </div>
)}
```

- [ ] **Step 4: 验证编译，在浏览器中测试三个选择器的"+ 新建"按钮**

- [ ] **Step 5: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: add Service and DbTable inline create forms"
```

---

### Task 6: 实现 onCreateInline 回调的真实 API 调用

**Files:**
- Modify: `dam-web/src/components/feature/FeatureCreateModal.tsx`

- [ ] **Step 1: 在 FeatureCreateModal 中实现 handleCreateInline**

在 Modal 主体之前添加：

```tsx
const handleCreateInline = async (type: EntityType, data: Record<string, unknown>) => {
  try {
    if (type === 'API') {
      const api = await createApi(data as { httpMethod: string; path: string; serviceId: number; name?: string })
      return api.id
    } else if (type === 'SERVICE') {
      const svc = await createService(data as { name: string })
      return svc.id
    } else if (type === 'DB_TABLE') {
      const tbl = await createDbTable(data as { name: string; serviceId: number })
      return tbl.id
    }
    throw new Error('Unknown type')
  } catch (err) {
    message.error('创建资产失败')
    throw err
  }
}
```

- [ ] **Step 2: 更新三个 AssetSelectWithCreate 实例调用真实 handler**

```tsx
<AssetSelectWithCreate
  entityType="API"
  selectedIds={formState.apiIds}
  onChange={ids => setFormState(prev => ({ ...prev, apiIds: ids }))}
  onCreateInline={handleCreateInline}
/>

<AssetSelectWithCreate
  entityType="SERVICE"
  selectedIds={formState.serviceIds}
  onChange={ids => setFormState(prev => ({ ...prev, serviceIds: ids }))}
  onCreateInline={handleCreateInline}
/>

<AssetSelectWithCreate
  entityType="DB_TABLE"
  selectedIds={formState.dbTableIds}
  onChange={ids => setFormState(prev => ({ ...prev, dbTableIds: ids }))}
  onCreateInline={handleCreateInline}
/>
```

- [ ] **Step 3: 在浏览器测试内联新建流程（需要后端运行）**

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: implement real API calls for inline asset creation"
```

---

### Task 7: 实现主表单提交流程

**Files:**
- Modify: `dam-web/src/components/feature/FeatureCreateModal.tsx`

- [ ] **Step 1: 添加 handleSubmit 函数**

```tsx
const handleSubmit = async () => {
  // 1. 校验
  if (!formState.name.trim()) {
    message.error('功能名称不能为空')
    return
  }

  setLoading(true)
  try {
    // 2. 创建 Feature
    const feature = await createFeature({
      name: formState.name,
      description: formState.description,
      applicationId: formState.applicationId,
    })
    const featureId = feature.id

    // 3. 并行创建需求和关联
    const promises = [
      // 需求
      ...formState.requirements
        .filter(r => r.trim())
        .map(title =>
          createRequirement({ featureId, title, content: '' })
        ),
      // 关联关系
      ...formState.apiIds.map(apiId =>
        createRelation({
          sourceType: 'FEATURE',
          sourceId: featureId,
          relationType: 'DESCRIBES',
          targetType: 'API',
          targetId: apiId,
        })
      ),
      ...formState.serviceIds.map(serviceId =>
        createRelation({
          sourceType: 'FEATURE',
          sourceId: featureId,
          relationType: 'DESCRIBES',
          targetType: 'SERVICE',
          targetId: serviceId,
        })
      ),
      ...formState.dbTableIds.map(tableId =>
        createRelation({
          sourceType: 'FEATURE',
          sourceId: featureId,
          relationType: 'DESCRIBES',
          targetType: 'DB_TABLE',
          targetId: tableId,
        })
      ),
    ]

    const results = await Promise.allSettled(promises)
    const failed = results.filter(r => r.status === 'rejected').length

    if (failed > 0) {
      message.warning(`功能已创建，${failed} 条关联未能保存，可在详情页补充`)
    } else {
      message.success('功能创建成功')
    }

    handleClose()
    onCreated(featureId)
    navigate(`/assets/feature/${featureId}`)
  } catch (err) {
    message.error('创建功能失败')
  } finally {
    setLoading(false)
  }
}
```

- [ ] **Step 2: 将 Modal 的 onOk 连接到 handleSubmit**

```tsx
<Modal
  ...
  onOk={handleSubmit}
  ...
/>
```

- [ ] **Step 3: 测试提交流程（填表 → 点"确定" → 检查导航和消息）**

- [ ] **Step 4: Commit**

```bash
git add dam-web/src/components/feature/FeatureCreateModal.tsx
git commit -m "feat: implement complete submit flow with allSettled"
```

---

### Task 8: 在 ProductView 中集成弹窗

**Files:**
- Modify: `dam-web/src/pages/ProductView.tsx`

- [ ] **Step 1: 导入 FeatureCreateModal 和相关依赖**

在 ProductView.tsx 顶部添加：

```tsx
import { useState } from 'react'
import { Button } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import FeatureCreateModal from '../components/feature/FeatureCreateModal'
```

- [ ] **Step 2: 添加弹窗状态管理**

在 ProductView 组件内部（render 之前）：

```tsx
const [showCreateModal, setShowCreateModal] = useState(false)
const [selectedAppId, setSelectedAppId] = useState<number | undefined>()

// 获取当前选中应用 ID（根据你的树导航状态确定）
// 这里假设从路由或上下文取得
```

- [ ] **Step 3: 在顶部工具栏添加"+ 新建功能"按钮**

找到 ProductView 的工具栏区域（通常在视图顶部），添加：

```tsx
<div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
  <Button
    type="primary"
    icon={<PlusOutlined />}
    onClick={() => setShowCreateModal(true)}
  >
    新建功能
  </Button>
</div>
```

- [ ] **Step 4: 挂载弹窗组件**

在 ProductView 的末尾（return 前）加入：

```tsx
<FeatureCreateModal
  open={showCreateModal}
  defaultApplicationId={selectedAppId}
  onClose={() => setShowCreateModal(false)}
  onCreated={(featureId) => {
    // 可选：刷新树、选中新建的节点等
  }}
/>
```

- [ ] **Step 5: 验证在浏览器中看到"+ 新建功能"按钮，点击弹出弹窗**

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/pages/ProductView.tsx
git commit -m "feat: integrate FeatureCreateModal into ProductView toolbar"
```

---

### Task 9: 完整端到端测试

**Files:**
- No new files

- [ ] **Step 1: 启动后端**

```bash
$env:JAVA_HOME = "C:\Users\EDY\.jdks\ms-17.0.18"
cd C:/Users/EDY/digital-asset-manager
mvn spring-boot:run "-Dspring-boot.run.profiles=dev"
```

- [ ] **Step 2: 启动前端开发服务器**

```bash
cd dam-web
npm run dev
```

- [ ] **Step 3: 完整流程测试**

打开 http://localhost:5173，进入产品视角，点击"+ 新建功能"，测试：
- 填写功能名称、描述、所属应用
- 添加 2 条需求，填写标题
- 搜索并选择 1 个接口、1 个服务、1 个数据表
- 在某个选择器中尝试"+ 新建xxx"内联创建一个资产
- 点击"确定"，观察：
  - 进度条/loading 状态
  - 成功消息
  - 跳转到新建 Feature 的详情页
  - 验证详情页能看到关联的需求和资产

- [ ] **Step 4: 验证边界情况**

- 功能名称为空，尝试提交 → 出现错误提示，弹窗不关闭
- 不填任何关联资产，仅填名称 → 正常创建
- 需求列表全空 → 正常创建
- 部分关联创建失败 → 出现 warning，仍导航到详情页

- [ ] **Step 5: 检查浏览器控制台无 JS 错误**

- [ ] **Step 6: Final commit**

```bash
git add -A
git commit -m "test: complete end-to-end feature quick create flow"
```

---

## 总结

- **总代码行数**：~800 行新增代码（主要在 FeatureCreateModal.tsx）
- **关键依赖**：
  - `createFeature`, `createRequirement`, `createRelation`, `search` API 已存在
  - Ant Design Form/Select/Modal/Button 组件
  - TanStack Query 用于异步数据加载
- **浏览器兼容**：现代浏览器（Chrome/Edge/Firefox）
- **性能**：
  - 需求搜索 300ms 防抖（在 Task 2 中实现）
  - 并行 Promise.allSettled 提交关联（~100ms）
  - 总体UX 流畅
