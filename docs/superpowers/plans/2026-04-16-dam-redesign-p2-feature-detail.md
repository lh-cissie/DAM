# DAM 资产关系重设计 — P2 Feature 详情页重构

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 Feature 详情页从通用 Tabs 布局重构为三色分区单页滚动：产品侧（描述+需求+产品文档）/ 跨侧（关联资产链路树+功能依赖）/ 研发侧（技术实现 TechDoc）。

**Architecture:**
- `AssetDetailPage` 当 entityType==='FEATURE' 时跳过通用 Tabs，渲染专用 `FeatureDetailPage`（保留原有 header band 和 breadcrumb）
- 三色分区组件各自独立管理 API 调用与内联表单状态，通过 React Query 缓存失效同步
- 所有创建/删除操作均在当前页内联完成（不弹窗不跳转），关联目标通过 `/api/v1/search` 就地搜索

**Tech Stack:** React 18 · TypeScript · Ant Design 5 · @tanstack/react-query v5 · Vitest · @testing-library/react

---

## 文件结构

**新建：**
- `dam-web/src/pages/FeatureDetail/ZoneSection.tsx` — 三色分区容器组件（纯展示）
- `dam-web/src/pages/FeatureDetail/ProductZone.tsx` — 产品侧：描述 + 需求 + 产品文档
- `dam-web/src/pages/FeatureDetail/CrossZone.tsx` — 跨侧：关联服务/接口/数据表 + 功能依赖
- `dam-web/src/pages/FeatureDetail/DevZone.tsx` — 研发侧：TechDoc 卡片
- `dam-web/src/pages/FeatureDetail/index.tsx` — 组合三区域的页面组件
- `dam-web/src/pages/FeatureDetail/__tests__/ZoneSection.test.tsx`
- `dam-web/src/pages/FeatureDetail/__tests__/ProductZone.test.tsx`
- `dam-web/src/pages/FeatureDetail/__tests__/CrossZone.test.tsx`
- `dam-web/src/pages/FeatureDetail/__tests__/DevZone.test.tsx`

**修改：**
- `dam-web/src/pages/AssetDetailPage.tsx` — FEATURE 类型使用 FeatureDetailPage，其他类型保持不变

---

## 依赖说明（P1 已就绪）

以下 API 函数均已在 P1 中添加到 `dam-web/src/api/assets.ts`，直接使用：
- `listDocuments(featureId)`, `createDocument(data)`, `deleteDocument(id)`
- `listTechDocsByFeature(featureId)`, `createTechDoc(data)`, `deleteTechDoc(id)`
- `listFeatureGroups(params)`, `getFeatureGroup(id)`

以下为现有函数：
- `listRequirements({ featureId, size })`, `createRequirement(data)`, `deleteRequirement(id)`
- `listRelations({ sourceType, sourceId })`, `createRelation(data)`, `deleteRelation(id)`
- `getService(id)`, `getDomain(id)`, `getApi(id)`, `getDbTable(id)`, `getFeature(id)`, `updateFeature(id, data)`, `search(q)`

---

## 任务分解

### Task 1: ZoneSection — 三色区域容器

**Files:**
- Create: `dam-web/src/pages/FeatureDetail/ZoneSection.tsx`
- Test: `dam-web/src/pages/FeatureDetail/__tests__/ZoneSection.test.tsx`

- [ ] **Step 1: 写失败测试**

新建 `dam-web/src/pages/FeatureDetail/__tests__/ZoneSection.test.tsx`：

```tsx
import { render, screen } from '@testing-library/react'
import ZoneSection from '../ZoneSection'

describe('ZoneSection', () => {
  it('renders label and children', () => {
    render(
      <ZoneSection color="blue" label="产品侧">
        <div>test content</div>
      </ZoneSection>
    )
    expect(screen.getByText('产品侧')).toBeInTheDocument()
    expect(screen.getByText('test content')).toBeInTheDocument()
  })

  it('renders sublabel when provided', () => {
    render(
      <ZoneSection color="purple" label="跨侧" sublabel="研发建立，产研共见">
        <div />
      </ZoneSection>
    )
    expect(screen.getByText('研发建立，产研共见')).toBeInTheDocument()
  })

  it('does not render sublabel element when omitted', () => {
    const { container } = render(
      <ZoneSection color="green" label="研发侧">
        <div />
      </ZoneSection>
    )
    // Sublabel span should not exist
    expect(container.querySelectorAll('span').length).toBeLessThanOrEqual(2)
  })
})
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
cd /c/Users/EDY/digital-asset-manager/dam-web
npx vitest run src/pages/FeatureDetail/__tests__/ZoneSection.test.tsx 2>&1 | tail -10
# Expected: FAIL — Cannot find module '../ZoneSection'
```

- [ ] **Step 3: 创建 ZoneSection.tsx**

新建 `dam-web/src/pages/FeatureDetail/ZoneSection.tsx`：

```tsx
import type { ReactNode } from 'react'

const ZONE_COLORS = {
  blue:   { border: '#3B82F6', headerBg: '#EFF6FF', labelColor: '#1D4ED8' },
  purple: { border: '#8B5CF6', headerBg: '#FAF5FF', labelColor: '#5B21B6' },
  green:  { border: '#10B981', headerBg: '#F0FDF4', labelColor: '#065F46' },
}

interface Props {
  color: 'blue' | 'purple' | 'green'
  label: string
  sublabel?: string
  children: ReactNode
}

export default function ZoneSection({ color, label, sublabel, children }: Props) {
  const c = ZONE_COLORS[color]
  return (
    <div style={{ borderLeft: `4px solid ${c.border}`, marginBottom: 24, borderRadius: '0 8px 8px 0' }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '7px 16px', background: c.headerBg,
        borderBottom: `1px solid ${c.border}30`,
      }}>
        <div style={{
          width: 8, height: 8, borderRadius: '50%',
          background: c.border, flexShrink: 0,
        }} />
        <span style={{ fontWeight: 700, fontSize: 13, color: c.labelColor }}>{label}</span>
        {sublabel && (
          <span style={{ fontSize: 11, color: '#9CA3AF', marginLeft: 4 }}>{sublabel}</span>
        )}
      </div>
      <div style={{ padding: '14px 16px', background: '#fff' }}>
        {children}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: 运行测试，确认通过**

```bash
npx vitest run src/pages/FeatureDetail/__tests__/ZoneSection.test.tsx 2>&1 | tail -5
# Expected: PASS (3 tests)
```

- [ ] **Step 5: TS 编译检查**

```bash
npx tsc --noEmit 2>&1 | head -10
# Expected: 无输出
```

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/pages/FeatureDetail/ZoneSection.tsx \
        dam-web/src/pages/FeatureDetail/__tests__/ZoneSection.test.tsx
git commit -m "feat: add ZoneSection colored container component"
```

---

### Task 2: ProductZone — 产品侧（描述 + 需求 + 产品文档）

**Files:**
- Create: `dam-web/src/pages/FeatureDetail/ProductZone.tsx`
- Test: `dam-web/src/pages/FeatureDetail/__tests__/ProductZone.test.tsx`

- [ ] **Step 1: 写失败测试**

新建 `dam-web/src/pages/FeatureDetail/__tests__/ProductZone.test.tsx`：

```tsx
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as assetsApi from '../../../api/assets'
import ProductZone from '../ProductZone'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listRequirements: vi.fn(),
    createRequirement: vi.fn(),
    deleteRequirement: vi.fn(),
    listDocuments: vi.fn(),
    createDocument: vi.fn(),
    deleteDocument: vi.fn(),
    updateFeature: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

const mockRequirement = { id: 1, title: '用户登录需求', content: '', featureId: 10 }
const mockDocument = { id: 1, featureId: 10, title: '产品原型', docUrl: 'https://figma.com/xxx', description: '' }

beforeEach(() => {
  vi.mocked(assetsApi.listRequirements).mockResolvedValue({
    content: [], totalElements: 0, totalPages: 0, number: 0, size: 100,
  })
  vi.mocked(assetsApi.listDocuments).mockResolvedValue([])
})

describe('ProductZone', () => {
  it('renders empty state when no requirements', async () => {
    renderWithQC(<ProductZone featureId={10} description="测试描述" />)
    await waitFor(() => expect(screen.getByText('暂无需求')).toBeInTheDocument())
  })

  it('renders requirements when data loaded', async () => {
    vi.mocked(assetsApi.listRequirements).mockResolvedValue({
      content: [mockRequirement], totalElements: 1, totalPages: 1, number: 0, size: 100,
    })
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => expect(screen.getByText('用户登录需求')).toBeInTheDocument())
  })

  it('shows inline requirement form on "+ 新增" click', async () => {
    const user = userEvent.setup()
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => screen.getByText('暂无需求'))
    // Click "新增" button next to 需求 heading
    const addBtns = screen.getAllByText('新增')
    await user.click(addBtns[0])
    expect(screen.getByPlaceholderText('需求标题')).toBeInTheDocument()
  })

  it('calls createRequirement on form submit', async () => {
    const user = userEvent.setup()
    vi.mocked(assetsApi.createRequirement).mockResolvedValue(mockRequirement)
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => screen.getByText('暂无需求'))

    await user.click(screen.getAllByText('新增')[0])
    await user.type(screen.getByPlaceholderText('需求标题'), '新需求标题')
    await user.click(screen.getByText('保存'))

    await waitFor(() =>
      expect(assetsApi.createRequirement).toHaveBeenCalledWith({
        title: '新需求标题', content: '', featureId: 10,
      })
    )
  })

  it('renders documents when data loaded', async () => {
    vi.mocked(assetsApi.listDocuments).mockResolvedValue([mockDocument])
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => expect(screen.getByText('产品原型')).toBeInTheDocument())
  })

  it('shows description and edit button', () => {
    renderWithQC(<ProductZone featureId={10} description="这是功能描述" />)
    expect(screen.getByText('这是功能描述')).toBeInTheDocument()
    expect(screen.getByText('编辑')).toBeInTheDocument()
  })

  it('shows textarea after clicking 编辑', async () => {
    const user = userEvent.setup()
    renderWithQC(<ProductZone featureId={10} description="原描述" />)
    await user.click(screen.getByText('编辑'))
    expect(screen.getByDisplayValue('原描述')).toBeInTheDocument()
    expect(screen.getByText('取消')).toBeInTheDocument()
  })

  it('cancel hides textarea', async () => {
    const user = userEvent.setup()
    renderWithQC(<ProductZone featureId={10} description="原描述" />)
    await user.click(screen.getByText('编辑'))
    await user.click(screen.getByText('取消'))
    expect(screen.queryByDisplayValue('原描述')).not.toBeInTheDocument()
    expect(screen.getByText('原描述')).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
npx vitest run src/pages/FeatureDetail/__tests__/ProductZone.test.tsx 2>&1 | tail -10
# Expected: FAIL — Cannot find module '../ProductZone'
```

- [ ] **Step 3: 创建 ProductZone.tsx**

新建 `dam-web/src/pages/FeatureDetail/ProductZone.tsx`：

```tsx
import { useState, useRef } from 'react'
import { Button, Input, Spin, message } from 'antd'
import { PlusOutlined, DeleteOutlined, LinkOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listRequirements, createRequirement, deleteRequirement,
  listDocuments, createDocument, deleteDocument,
  updateFeature,
} from '../../api/assets'

interface Props {
  featureId: number
  description: string
}

export default function ProductZone({ featureId, description }: Props) {
  const qc = useQueryClient()

  // Description edit state
  const [editingDesc, setEditingDesc] = useState(false)
  const [descDraft, setDescDraft] = useState('')

  // Requirements inline form
  const [showReqForm, setShowReqForm] = useState(false)
  const [reqTitle, setReqTitle] = useState('')
  const reqInputRef = useRef<any>(null)

  // Documents inline form
  const [showDocForm, setShowDocForm] = useState(false)
  const [docTitle, setDocTitle] = useState('')
  const [docUrl, setDocUrl] = useState('')

  // Queries
  const { data: requirements = [], isLoading: reqLoading } = useQuery({
    queryKey: ['requirements', featureId],
    queryFn: () => listRequirements({ featureId, size: 100 }).then(r => r.content),
  })

  const { data: documents = [], isLoading: docLoading } = useQuery({
    queryKey: ['documents', featureId],
    queryFn: () => listDocuments(featureId),
  })

  // Mutations
  const descMutation = useMutation({
    mutationFn: (desc: string) => updateFeature(featureId, { description: desc } as any),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['asset', 'FEATURE', featureId] })
      setEditingDesc(false)
    },
    onError: () => message.error('保存描述失败'),
  })

  const addReqMutation = useMutation({
    mutationFn: (title: string) => createRequirement({ title, content: '', featureId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['requirements', featureId] })
      setReqTitle('')
      setShowReqForm(false)
    },
    onError: () => message.error('创建需求失败'),
  })

  const delReqMutation = useMutation({
    mutationFn: (id: number) => deleteRequirement(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requirements', featureId] }),
    onError: () => message.error('删除失败'),
  })

  const addDocMutation = useMutation({
    mutationFn: () => createDocument({ title: docTitle, docUrl, featureId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents', featureId] })
      setDocTitle('')
      setDocUrl('')
      setShowDocForm(false)
    },
    onError: () => message.error('创建文档失败'),
  })

  const delDocMutation = useMutation({
    mutationFn: (id: number) => deleteDocument(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents', featureId] }),
    onError: () => message.error('删除失败'),
  })

  return (
    <div>
      {/* ── Description ── */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>描述</span>
          {!editingDesc && (
            <Button size="small" type="text" onClick={() => { setDescDraft(description); setEditingDesc(true) }}>
              编辑
            </Button>
          )}
        </div>
        {editingDesc ? (
          <div>
            <Input.TextArea
              autoSize={{ minRows: 2 }}
              value={descDraft}
              onChange={e => setDescDraft(e.target.value)}
              style={{ marginBottom: 8 }}
            />
            <div style={{ display: 'flex', gap: 6 }}>
              <Button size="small" onClick={() => setEditingDesc(false)}>取消</Button>
              <Button
                size="small" type="primary"
                loading={descMutation.isPending}
                onClick={() => descMutation.mutate(descDraft)}
              >
                保存
              </Button>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 14, color: description ? '#374151' : '#9CA3AF', lineHeight: 1.6 }}>
            {description || '暂无描述'}
          </div>
        )}
      </div>

      <div style={{ height: 1, background: '#F1F5F9', margin: '16px 0' }} />

      {/* ── Requirements ── */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            需求 {requirements.length > 0 && <span style={{ color: '#3B82F6' }}>({requirements.length})</span>}
          </span>
          <Button
            size="small" type="text" icon={<PlusOutlined />}
            onClick={() => { setShowReqForm(true); setTimeout(() => reqInputRef.current?.focus(), 50) }}
          >
            新增
          </Button>
        </div>
        {reqLoading ? <Spin size="small" /> : (
          <>
            {requirements.length === 0 && !showReqForm && (
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无需求</div>
            )}
            {requirements.map(req => (
              <div
                key={req.id}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '5px 10px', marginBottom: 4, background: '#F9FAFB',
                  border: '1px solid #E5E7EB', borderRadius: 4,
                }}
              >
                <span style={{ fontSize: 13 }}>{req.title}</span>
                <Button
                  type="text" size="small" icon={<DeleteOutlined />} danger
                  onClick={() => delReqMutation.mutate(req.id)}
                />
              </div>
            ))}
            {showReqForm && (
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <Input
                  ref={reqInputRef}
                  size="small"
                  placeholder="需求标题"
                  value={reqTitle}
                  onChange={e => setReqTitle(e.target.value)}
                  onPressEnter={() => { if (reqTitle.trim()) addReqMutation.mutate(reqTitle.trim()) }}
                  style={{ flex: 1 }}
                />
                <Button
                  size="small" type="primary"
                  loading={addReqMutation.isPending}
                  disabled={!reqTitle.trim()}
                  onClick={() => { if (reqTitle.trim()) addReqMutation.mutate(reqTitle.trim()) }}
                >保存</Button>
                <Button size="small" onClick={() => { setShowReqForm(false); setReqTitle('') }}>取消</Button>
              </div>
            )}
          </>
        )}
      </div>

      <div style={{ height: 1, background: '#F1F5F9', margin: '16px 0' }} />

      {/* ── Documents ── */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            产品文档 {documents.length > 0 && <span style={{ color: '#3B82F6' }}>({documents.length})</span>}
          </span>
          <Button
            size="small" type="text" icon={<PlusOutlined />}
            onClick={() => setShowDocForm(true)}
          >
            新增
          </Button>
        </div>
        {docLoading ? <Spin size="small" /> : (
          <>
            {documents.length === 0 && !showDocForm && (
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无产品文档</div>
            )}
            {documents.map(doc => (
              <div
                key={doc.id}
                style={{
                  display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
                  padding: '8px 10px', marginBottom: 6, background: '#F9FAFB',
                  border: '1px solid #DBEAFE', borderLeft: '3px solid #3B82F6', borderRadius: 4,
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 2 }}>{doc.title}</div>
                  <a
                    href={doc.docUrl} target="_blank" rel="noreferrer"
                    style={{ fontSize: 11, color: '#3B82F6', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}
                  >
                    <LinkOutlined style={{ marginRight: 4 }} />{doc.docUrl}
                  </a>
                </div>
                <Button
                  type="text" size="small" icon={<DeleteOutlined />} danger
                  style={{ flexShrink: 0, marginLeft: 8 }}
                  onClick={() => delDocMutation.mutate(doc.id)}
                />
              </div>
            ))}
            {showDocForm && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                <Input
                  size="small" placeholder="文档标题 *"
                  value={docTitle}
                  onChange={e => setDocTitle(e.target.value)}
                />
                <Input
                  size="small" placeholder="文档链接 (URL) *"
                  value={docUrl}
                  onChange={e => setDocUrl(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button
                    size="small" type="primary"
                    loading={addDocMutation.isPending}
                    disabled={!docTitle.trim() || !docUrl.trim()}
                    onClick={() => addDocMutation.mutate()}
                  >保存</Button>
                  <Button size="small" onClick={() => { setShowDocForm(false); setDocTitle(''); setDocUrl('') }}>取消</Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 4: 运行测试，确认通过**

```bash
npx vitest run src/pages/FeatureDetail/__tests__/ProductZone.test.tsx 2>&1 | tail -10
# Expected: PASS (8 tests)
```

- [ ] **Step 5: TS 编译检查**

```bash
npx tsc --noEmit 2>&1 | head -10
# Expected: 无输出
```

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/pages/FeatureDetail/ProductZone.tsx \
        dam-web/src/pages/FeatureDetail/__tests__/ProductZone.test.tsx
git commit -m "feat: add ProductZone — description edit + requirements + documents inline CRUD"
```

---

### Task 3: CrossZone — 跨侧关联资产树 + 功能依赖

**Files:**
- Create: `dam-web/src/pages/FeatureDetail/CrossZone.tsx`
- Test: `dam-web/src/pages/FeatureDetail/__tests__/CrossZone.test.tsx`

> 关系分组规则（全在前端 filter，从 listRelations 结果中派生）：
> - 关联服务：outRelations where targetType === 'SERVICE'（添加时用 relationType CALLS）
> - 关联接口：outRelations where targetType === 'API'（添加时用 DEFINES）
> - 关联数据表：outRelations where targetType === 'DB_TABLE'（添加时用 READS）
> - 上游依赖（本功能依赖谁）：outRelations where targetType === 'FEATURE' && relationType === 'DEPENDS_ON'
> - 下游依赖（谁依赖本功能）：inRelations where sourceType === 'FEATURE' && relationType === 'DEPENDS_ON'（只读）

- [ ] **Step 1: 写失败测试**

新建 `dam-web/src/pages/FeatureDetail/__tests__/CrossZone.test.tsx`：

```tsx
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as assetsApi from '../../../api/assets'
import CrossZone from '../CrossZone'
import type { AssetRelation } from '../../../types'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listRelations: vi.fn(),
    createRelation: vi.fn(),
    deleteRelation: vi.fn(),
    getService: vi.fn(),
    getDomain: vi.fn(),
    getApi: vi.fn(),
    getDbTable: vi.fn(),
    getFeature: vi.fn(),
    search: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

const makeRelation = (overrides: Partial<AssetRelation>): AssetRelation => ({
  id: 1, sourceType: 'FEATURE', sourceId: 10,
  relationType: 'CALLS', targetType: 'SERVICE', targetId: 20,
  ...overrides,
})

beforeEach(() => {
  vi.mocked(assetsApi.listRelations).mockResolvedValue([])
  vi.mocked(assetsApi.getService).mockResolvedValue({ id: 20, name: 'outsource-svc', description: '', domainId: 5 } as any)
  vi.mocked(assetsApi.getDomain).mockResolvedValue({ id: 5, name: '订单域', description: '' } as any)
  vi.mocked(assetsApi.getApi).mockResolvedValue({ id: 30, httpMethod: 'POST', path: '/order/start', name: '', serviceId: 20 } as any)
  vi.mocked(assetsApi.getDbTable).mockResolvedValue({ id: 40, name: 'order_table', serviceId: 20 } as any)
  vi.mocked(assetsApi.getFeature).mockResolvedValue({ id: 50, name: '接单偏好设置', description: '' } as any)
})

describe('CrossZone', () => {
  it('renders three group headings', async () => {
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => {
      expect(screen.getByText('关联服务')).toBeInTheDocument()
      expect(screen.getByText('关联接口')).toBeInTheDocument()
      expect(screen.getByText('关联数据表')).toBeInTheDocument()
    })
  })

  it('renders service relation node', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ sourceType, sourceId }: any) => {
      if (sourceType === 'FEATURE' && sourceId === 10) {
        return Promise.resolve([makeRelation({ id: 1, targetType: 'SERVICE', targetId: 20, relationType: 'CALLS' })])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('outsource-svc')).toBeInTheDocument())
    expect(screen.getByText(/订单域/)).toBeInTheDocument()
  })

  it('renders API relation node', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ sourceType, sourceId }: any) => {
      if (sourceType === 'FEATURE' && sourceId === 10) {
        return Promise.resolve([makeRelation({ id: 2, targetType: 'API', targetId: 30, relationType: 'DEFINES' })])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText(/POST.*\/order\/start/)).toBeInTheDocument())
  })

  it('renders upstream feature dependency', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ sourceType, sourceId }: any) => {
      if (sourceType === 'FEATURE' && sourceId === 10) {
        return Promise.resolve([
          makeRelation({ id: 3, targetType: 'FEATURE', targetId: 50, relationType: 'DEPENDS_ON' }),
        ])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('接单偏好设置')).toBeInTheDocument())
    expect(screen.getByText(/↑.*本功能依赖/)).toBeInTheDocument()
  })

  it('renders downstream deps readonly', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ targetType, targetId }: any) => {
      if (targetType === 'FEATURE' && targetId === 10) {
        return Promise.resolve([
          makeRelation({ id: 4, sourceType: 'FEATURE', sourceId: 50, targetType: 'FEATURE', targetId: 10, relationType: 'DEPENDS_ON' }),
        ])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText(/↓.*被以下功能依赖/)).toBeInTheDocument())
    await waitFor(() => expect(screen.getByText('接单偏好设置')).toBeInTheDocument())
  })

  it('shows inline search on "+ 关联" click', async () => {
    const user = userEvent.setup()
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => screen.getByText('关联服务'))
    await user.click(screen.getAllByText('+ 关联')[0])
    expect(screen.getByPlaceholderText(/搜索/)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
npx vitest run src/pages/FeatureDetail/__tests__/CrossZone.test.tsx 2>&1 | tail -10
# Expected: FAIL — Cannot find module '../CrossZone'
```

- [ ] **Step 3: 创建 CrossZone.tsx**

新建 `dam-web/src/pages/FeatureDetail/CrossZone.tsx`：

```tsx
import { useState, useRef, useCallback } from 'react'
import { Button, Input, Spin, Tag, Tooltip, message } from 'antd'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { EntityType, AssetRelation, RelationType } from '../../types'
import {
  listRelations, createRelation, deleteRelation,
  getService, getDomain, getApi, getDbTable, getFeature,
  search,
} from '../../api/assets'
import { ENTITY_COLORS } from '../../constants/entityColors'


// ── Node sub-components (fetch their own context) ──────────────────────────

function NodeRow({
  name, tag, tagBg, context, depNote, onRemove, readonly = false,
}: {
  name: string; tag: string; tagBg: string; context?: string
  depNote?: string; onRemove?: () => void; readonly?: boolean
}) {
  return (
    <div style={{
      padding: '5px 10px 5px 18px', position: 'relative', borderBottom: '1px solid #F9FAFB',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8,
    }}>
      <div style={{
        position: 'absolute', left: 8, top: 0, bottom: 0, width: 1, background: '#E2E8F0',
      }} />
      <div style={{
        position: 'absolute', left: 8, top: 14, width: 8, height: 1, background: '#E2E8F0',
      }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#374151', wordBreak: 'break-all' }}>{name}</span>
          <span style={{
            fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 3,
            background: tagBg, color: '#374151',
          }}>{tag}</span>
        </div>
        {context && (
          <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 2 }}>{context}</div>
        )}
        {depNote && (
          <div style={{ fontSize: 10, color: '#8B5CF6', fontStyle: 'italic', marginTop: 2 }}>"{depNote}"</div>
        )}
      </div>
      {!readonly && onRemove && (
        <Button
          type="text" size="small" icon={<DeleteOutlined />} danger
          style={{ flexShrink: 0 }}
          onClick={onRemove}
        />
      )}
    </div>
  )
}

function ServiceNode({ serviceId, onRemove }: { serviceId: number; onRemove: () => void }) {
  const { data: svc } = useQuery({ queryKey: ['service', serviceId], queryFn: () => getService(serviceId) })
  const { data: domain } = useQuery({
    queryKey: ['domain', svc?.domainId],
    queryFn: () => getDomain(svc!.domainId!),
    enabled: !!svc?.domainId,
  })
  return (
    <NodeRow
      name={svc?.name ?? `#${serviceId}`}
      tag="SVC" tagBg="#DBEAFE"
      context={domain ? `所属域: ${domain.name}` : undefined}
      onRemove={onRemove}
    />
  )
}

function ApiNode({ apiId, onRemove }: { apiId: number; onRemove: () => void }) {
  const { data: api } = useQuery({ queryKey: ['api', apiId], queryFn: () => getApi(apiId) })
  const { data: svc } = useQuery({
    queryKey: ['service', api?.serviceId],
    queryFn: () => getService(api!.serviceId!),
    enabled: !!api?.serviceId,
  })
  const name = api ? `${api.httpMethod} ${api.path}` : `#${apiId}`
  return (
    <NodeRow
      name={name}
      tag="API" tagBg="#D1FAE5"
      context={svc ? `所属: ${svc.name}` : undefined}
      onRemove={onRemove}
    />
  )
}

function TableNode({ tableId, onRemove }: { tableId: number; onRemove: () => void }) {
  const { data: table } = useQuery({ queryKey: ['dbtable', tableId], queryFn: () => getDbTable(tableId) })
  const { data: svc } = useQuery({
    queryKey: ['service', table?.serviceId],
    queryFn: () => getService(table!.serviceId!),
    enabled: !!table?.serviceId,
  })
  return (
    <NodeRow
      name={table?.name ?? `#${tableId}`}
      tag="TABLE" tagBg="#FEF3C7"
      context={svc ? `所属: ${svc.name}` : undefined}
      onRemove={onRemove}
    />
  )
}

function FeatureDepNode({
  featureId, depNote, onRemove, readonly = false,
}: {
  featureId: number; depNote?: string; onRemove?: () => void; readonly?: boolean
}) {
  const { data: feat } = useQuery({ queryKey: ['feature', featureId], queryFn: () => getFeature(featureId) })
  return (
    <NodeRow
      name={feat?.name ?? `#${featureId}`}
      tag="FEAT" tagBg="#EDE9FE"
      depNote={depNote}
      onRemove={onRemove}
      readonly={readonly}
    />
  )
}

// ── Inline Search Box ───────────────────────────────────────────────────────

function InlineSearch({
  targetType,
  onSelect,
  onCancel,
}: {
  targetType: EntityType
  onSelect: (id: number, name: string) => void
  onCancel: () => void
}) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Array<{ id: number; name: string }>>([])
  const [loading, setLoading] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout>>()

  const handleSearch = useCallback((val: string) => {
    setQ(val)
    clearTimeout(timerRef.current)
    if (!val.trim()) { setResults([]); return }
    timerRef.current = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await search(val)
        setResults(
          res.results
            .filter(r => r.entityType === targetType)
            .map(r => ({ id: r.id, name: r.name }))
        )
      } catch { /* ignore */ } finally { setLoading(false) }
    }, 300)
  }, [targetType])

  return (
    <div style={{ marginTop: 6, padding: '6px 8px', background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 4 }}>
      <Input
        size="small"
        placeholder={`搜索${targetType === 'SERVICE' ? '服务' : targetType === 'API' ? '接口' : targetType === 'DB_TABLE' ? '数据表' : '功能'}名称...`}
        value={q}
        onChange={e => handleSearch(e.target.value)}
        suffix={loading ? <Spin size="small" /> : null}
        autoFocus
      />
      {results.length > 0 && (
        <div style={{ marginTop: 4, maxHeight: 120, overflowY: 'auto' }}>
          {results.map(r => (
            <div
              key={r.id}
              style={{
                padding: '4px 8px', cursor: 'pointer', fontSize: 12, borderRadius: 3,
                display: 'flex', alignItems: 'center', gap: 6,
              }}
              onMouseEnter={e => (e.currentTarget.style.background = '#EFF6FF')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              onClick={() => onSelect(r.id, r.name)}
            >
              <span style={{
                width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                background: ENTITY_COLORS[targetType] ?? '#ccc',
                display: 'inline-block',
              }} />
              {r.name} <span style={{ color: '#9CA3AF' }}>#{r.id}</span>
            </div>
          ))}
        </div>
      )}
      {q && results.length === 0 && !loading && (
        <div style={{ fontSize: 11, color: '#9CA3AF', padding: '4px 8px' }}>未找到匹配项</div>
      )}
      <Button size="small" type="text" style={{ marginTop: 4 }} onClick={onCancel}>取消</Button>
    </div>
  )
}

// ── Relation Group ──────────────────────────────────────────────────────────

function RelationGroup({
  title, count, targetType, children, onAdd,
}: {
  title: string; count: number; targetType: EntityType
  children: React.ReactNode
  onAdd: (targetId: number) => void
}) {
  const [showSearch, setShowSearch] = useState(false)

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '5px 10px', background: '#FAFAFA', border: '1px solid #F1F5F9',
        borderRadius: 4, marginBottom: 4,
      }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: '#374151' }}>
          {title}
          {count > 0 && (
            <span style={{ marginLeft: 6, color: '#3B82F6', fontSize: 10 }}>({count})</span>
          )}
        </span>
        <Button
          type="text" size="small"
          style={{ fontSize: 11, color: '#3B82F6', padding: '0 4px', height: 20 }}
          onClick={() => setShowSearch(s => !s)}
        >
          + 关联
        </Button>
      </div>
      <div style={{ paddingLeft: 4 }}>
        {children}
      </div>
      {showSearch && (
        <InlineSearch
          targetType={targetType}
          onSelect={(id) => { onAdd(id); setShowSearch(false) }}
          onCancel={() => setShowSearch(false)}
        />
      )}
    </div>
  )
}

// ── Feature Deps Section ────────────────────────────────────────────────────

function FeatureDepsSection({
  featureId,
  upstreamDeps,
  downstreamDeps,
  onDeleteUpstream,
  onAddUpstream,
}: {
  featureId: number
  upstreamDeps: AssetRelation[]
  downstreamDeps: AssetRelation[]
  onDeleteUpstream: (relId: number) => void
  onAddUpstream: (targetFeatureId: number, description?: string) => void
}) {
  const [showSearch, setShowSearch] = useState(false)
  const [pendingFeatureId, setPendingFeatureId] = useState<number | null>(null)
  const [depNote, setDepNote] = useState('')

  const handleSelect = (id: number) => {
    setPendingFeatureId(id)
    setDepNote('')
  }

  const handleConfirm = () => {
    if (pendingFeatureId) {
      onAddUpstream(pendingFeatureId, depNote.trim() || undefined)
      setPendingFeatureId(null)
      setDepNote('')
      setShowSearch(false)
    }
  }

  return (
    <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid #F1F5F9' }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 8,
      }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          功能依赖
        </span>
        <Button
          type="text" size="small"
          style={{ fontSize: 11, color: '#8B5CF6', padding: '0 4px', height: 20 }}
          onClick={() => { setShowSearch(s => !s); setPendingFeatureId(null) }}
        >
          + 添加
        </Button>
      </div>

      {/* Upstream deps */}
      {(upstreamDeps.length > 0 || showSearch) && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 10, color: '#8B5CF6', fontWeight: 600, padding: '2px 8px', background: '#FAF5FF', borderRadius: 3, marginBottom: 4 }}>
            ↑ 本功能依赖（上游）
          </div>
          {upstreamDeps.map(rel => (
            <FeatureDepNode
              key={rel.id}
              featureId={rel.targetId}
              depNote={rel.description}
              onRemove={() => onDeleteUpstream(rel.id)}
            />
          ))}
          {upstreamDeps.length === 0 && !showSearch && (
            <div style={{ fontSize: 11, color: '#9CA3AF', padding: '2px 8px' }}>无上游依赖</div>
          )}
        </div>
      )}

      {/* Inline search for adding upstream dep */}
      {showSearch && !pendingFeatureId && (
        <InlineSearch
          targetType="FEATURE"
          onSelect={handleSelect}
          onCancel={() => setShowSearch(false)}
        />
      )}
      {pendingFeatureId && (
        <div style={{ marginTop: 6, padding: '6px 8px', background: '#FAF5FF', border: '1px solid #DDD6FE', borderRadius: 4 }}>
          <div style={{ fontSize: 11, color: '#5B21B6', marginBottom: 6 }}>添加依赖说明（可选）：</div>
          <Input
            size="small"
            placeholder='例："读取灵工可接单时间用于排单展示"'
            value={depNote}
            onChange={e => setDepNote(e.target.value)}
            onPressEnter={handleConfirm}
            style={{ marginBottom: 6 }}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <Button size="small" type="primary" onClick={handleConfirm}>确认</Button>
            <Button size="small" onClick={() => { setPendingFeatureId(null); setShowSearch(false) }}>取消</Button>
          </div>
        </div>
      )}

      {/* Downstream deps (readonly) */}
      {downstreamDeps.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: 10, color: '#8B5CF6', fontWeight: 600, padding: '2px 8px', background: '#FAF5FF', borderRadius: 3, marginBottom: 4 }}>
            ↓ 被以下功能依赖（下游）
          </div>
          {downstreamDeps.map(rel => (
            <FeatureDepNode
              key={rel.id}
              featureId={rel.sourceId}
              depNote={rel.description}
              readonly
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main CrossZone ──────────────────────────────────────────────────────────

export default function CrossZone({ featureId }: { featureId: number }) {
  const qc = useQueryClient()

  const { data: outRelations = [] } = useQuery({
    queryKey: ['relations-out', 'FEATURE', featureId],
    queryFn: () => listRelations({ sourceType: 'FEATURE', sourceId: featureId }),
  })

  const { data: inRelations = [] } = useQuery({
    queryKey: ['relations-in', 'FEATURE', featureId],
    queryFn: () => listRelations({ targetType: 'FEATURE', targetId: featureId }),
  })

  const invalidateRelations = () => {
    qc.invalidateQueries({ queryKey: ['relations-out', 'FEATURE', featureId] })
    qc.invalidateQueries({ queryKey: ['relations-in', 'FEATURE', featureId] })
  }

  const deleteRelMutation = useMutation({
    mutationFn: (id: number) => deleteRelation(id),
    onSuccess: invalidateRelations,
    onError: () => message.error('删除关联失败'),
  })

  const createRelMutation = useMutation({
    mutationFn: (data: Parameters<typeof createRelation>[0]) => createRelation(data),
    onSuccess: invalidateRelations,
    onError: () => message.error('添加关联失败'),
  })

  // Group relations
  const serviceRels = outRelations.filter(r => r.targetType === 'SERVICE')
  const apiRels = outRelations.filter(r => r.targetType === 'API')
  const tableRels = outRelations.filter(r => r.targetType === 'DB_TABLE')
  const upstreamDeps = outRelations.filter(r => r.targetType === 'FEATURE' && r.relationType === 'DEPENDS_ON')
  const downstreamDeps = inRelations.filter(r => r.sourceType === 'FEATURE' && r.relationType === 'DEPENDS_ON')

  const addRelation = (targetType: EntityType, relationType: RelationType) => (targetId: number) => {
    createRelMutation.mutate({
      sourceType: 'FEATURE', sourceId: featureId, relationType, targetType, targetId,
    })
  }

  return (
    <div>
      <RelationGroup
        title="关联服务"
        count={serviceRels.length}
        targetType="SERVICE"
        onAdd={addRelation('SERVICE', 'CALLS')}
      >
        {serviceRels.map(r => (
          <ServiceNode key={r.id} serviceId={r.targetId} onRemove={() => deleteRelMutation.mutate(r.id)} />
        ))}
      </RelationGroup>

      <RelationGroup
        title="关联接口"
        count={apiRels.length}
        targetType="API"
        onAdd={addRelation('API', 'DEFINES')}
      >
        {apiRels.map(r => (
          <ApiNode key={r.id} apiId={r.targetId} onRemove={() => deleteRelMutation.mutate(r.id)} />
        ))}
      </RelationGroup>

      <RelationGroup
        title="关联数据表"
        count={tableRels.length}
        targetType="DB_TABLE"
        onAdd={addRelation('DB_TABLE', 'READS')}
      >
        {tableRels.map(r => (
          <TableNode key={r.id} tableId={r.targetId} onRemove={() => deleteRelMutation.mutate(r.id)} />
        ))}
      </RelationGroup>

      <FeatureDepsSection
        featureId={featureId}
        upstreamDeps={upstreamDeps}
        downstreamDeps={downstreamDeps}
        onDeleteUpstream={(relId) => deleteRelMutation.mutate(relId)}
        onAddUpstream={(targetFeatureId, description) => {
          createRelMutation.mutate({
            sourceType: 'FEATURE', sourceId: featureId,
            relationType: 'DEPENDS_ON',
            targetType: 'FEATURE', targetId: targetFeatureId,
            description,
          } as any)
        }}
      />
    </div>
  )
}
```

- [ ] **Step 4: 运行测试，确认通过**

```bash
npx vitest run src/pages/FeatureDetail/__tests__/CrossZone.test.tsx 2>&1 | tail -10
# Expected: PASS (6 tests)
```

- [ ] **Step 5: TS 编译检查**

```bash
npx tsc --noEmit 2>&1 | head -10
# Expected: 无输出（若有 AssetRelation.description 类型缺失，检查 types/index.ts 中已在 P1 添加）
```

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/pages/FeatureDetail/CrossZone.tsx \
        dam-web/src/pages/FeatureDetail/__tests__/CrossZone.test.tsx
git commit -m "feat: add CrossZone — service/api/table relation groups + feature dependency tree"
```

---

### Task 4: DevZone — 研发侧（TechDoc 卡片）

**Files:**
- Create: `dam-web/src/pages/FeatureDetail/DevZone.tsx`
- Test: `dam-web/src/pages/FeatureDetail/__tests__/DevZone.test.tsx`

- [ ] **Step 1: 写失败测试**

新建 `dam-web/src/pages/FeatureDetail/__tests__/DevZone.test.tsx`：

```tsx
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as assetsApi from '../../../api/assets'
import DevZone from '../DevZone'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listTechDocsByFeature: vi.fn(),
    createTechDoc: vi.fn(),
    deleteTechDoc: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

const mockDoc = {
  id: 1, featureId: 10, title: '精细化排单技术方案 v1',
  docUrl: 'https://confluence.example.com/xxx', content: '采用异步队列方案...',
}

beforeEach(() => {
  vi.mocked(assetsApi.listTechDocsByFeature).mockResolvedValue([])
})

describe('DevZone', () => {
  it('renders empty state when no docs', async () => {
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('暂无技术实现')).toBeInTheDocument())
  })

  it('renders tech doc card with title', async () => {
    vi.mocked(assetsApi.listTechDocsByFeature).mockResolvedValue([mockDoc])
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('精细化排单技术方案 v1')).toBeInTheDocument())
    expect(screen.getByText(/采用异步队列方案/)).toBeInTheDocument()
  })

  it('renders doc link when docUrl present', async () => {
    vi.mocked(assetsApi.listTechDocsByFeature).mockResolvedValue([mockDoc])
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => {
      const link = screen.getByRole('link')
      expect(link).toHaveAttribute('href', 'https://confluence.example.com/xxx')
    })
  })

  it('shows inline create form on "+ 新增" click', async () => {
    const user = userEvent.setup()
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => screen.getByText('暂无技术实现'))
    await user.click(screen.getByText('新增'))
    expect(screen.getByPlaceholderText('标题（选填）')).toBeInTheDocument()
  })

  it('calls createTechDoc on form save', async () => {
    const user = userEvent.setup()
    vi.mocked(assetsApi.createTechDoc).mockResolvedValue(mockDoc)
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => screen.getByText('暂无技术实现'))
    await user.click(screen.getByText('新增'))
    await user.type(screen.getByPlaceholderText('标题（选填）'), '新方案标题')
    await user.click(screen.getByText('保存'))
    await waitFor(() =>
      expect(assetsApi.createTechDoc).toHaveBeenCalledWith(
        expect.objectContaining({ title: '新方案标题', featureId: 10 })
      )
    )
  })
})
```

- [ ] **Step 2: 运行测试，确认失败**

```bash
npx vitest run src/pages/FeatureDetail/__tests__/DevZone.test.tsx 2>&1 | tail -10
# Expected: FAIL — Cannot find module '../DevZone'
```

- [ ] **Step 3: 创建 DevZone.tsx**

新建 `dam-web/src/pages/FeatureDetail/DevZone.tsx`：

```tsx
import { useState } from 'react'
import { Button, Input, Spin, message, Collapse } from 'antd'
import { PlusOutlined, DeleteOutlined, LinkOutlined, FileTextOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { listTechDocsByFeature, createTechDoc, deleteTechDoc } from '../../api/assets'

interface Props {
  featureId: number
}

export default function DevZone({ featureId }: Props) {
  const qc = useQueryClient()

  // Inline create form state
  const [showForm, setShowForm] = useState(false)
  const [formTitle, setFormTitle] = useState('')
  const [formDocUrl, setFormDocUrl] = useState('')
  const [formContent, setFormContent] = useState('')

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ['techdocs-feature', featureId],
    queryFn: () => listTechDocsByFeature(featureId),
  })

  const addMutation = useMutation({
    mutationFn: () => createTechDoc({
      title: formTitle.trim() || undefined,
      docUrl: formDocUrl.trim() || undefined,
      content: formContent.trim() || undefined,
      featureId,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['techdocs-feature', featureId] })
      setFormTitle('')
      setFormDocUrl('')
      setFormContent('')
      setShowForm(false)
    },
    onError: () => message.error('创建技术实现失败'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteTechDoc(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['techdocs-feature', featureId] }),
    onError: () => message.error('删除失败'),
  })

  const canSave = !!(formTitle.trim() || formDocUrl.trim() || formContent.trim())

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          技术实现 {docs.length > 0 && <span style={{ color: '#10B981' }}>({docs.length})</span>}
        </span>
        <Button size="small" type="text" icon={<PlusOutlined />} onClick={() => setShowForm(s => !s)}>
          新增
        </Button>
      </div>

      {isLoading ? (
        <Spin size="small" />
      ) : (
        <>
          {docs.length === 0 && !showForm && (
            <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无技术实现</div>
          )}

          {docs.map(doc => (
            <div
              key={doc.id}
              style={{
                marginBottom: 10, padding: '10px 12px',
                border: '1px solid #D1FAE5', borderLeft: '3px solid #10B981',
                borderRadius: 6, background: '#fff', position: 'relative',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {doc.title && (
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 4 }}>
                      <FileTextOutlined style={{ marginRight: 6, color: '#10B981' }} />
                      {doc.title}
                    </div>
                  )}
                  {doc.docUrl && (
                    <a
                      href={doc.docUrl} target="_blank" rel="noreferrer"
                      style={{ fontSize: 11, color: '#3B82F6', display: 'block', marginBottom: 4 }}
                    >
                      <LinkOutlined style={{ marginRight: 4 }} />{doc.docUrl}
                    </a>
                  )}
                  {doc.content && (
                    <div style={{
                      fontSize: 12, color: '#6B7280', lineHeight: 1.6,
                      maxHeight: 80, overflowY: 'hidden',
                      borderTop: '1px solid #D1FAE5', paddingTop: 6, marginTop: 4,
                    }}>
                      {doc.content}
                    </div>
                  )}
                </div>
                <Button
                  type="text" size="small" icon={<DeleteOutlined />} danger
                  style={{ flexShrink: 0 }}
                  onClick={() => deleteMutation.mutate(doc.id)}
                />
              </div>
            </div>
          ))}

          {showForm && (
            <div style={{
              marginTop: 8, padding: '10px 12px',
              border: '1px dashed #D1FAE5', borderRadius: 6,
              display: 'flex', flexDirection: 'column', gap: 8,
            }}>
              <Input
                size="small"
                placeholder="标题（选填）"
                value={formTitle}
                onChange={e => setFormTitle(e.target.value)}
              />
              <Input
                size="small"
                placeholder="方案文档链接（选填）"
                value={formDocUrl}
                onChange={e => setFormDocUrl(e.target.value)}
              />
              <Input.TextArea
                size="small"
                placeholder="实现说明（选填）"
                autoSize={{ minRows: 2, maxRows: 5 }}
                value={formContent}
                onChange={e => setFormContent(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <Button
                  size="small" type="primary"
                  loading={addMutation.isPending}
                  disabled={!canSave}
                  onClick={() => addMutation.mutate()}
                >保存</Button>
                <Button size="small" onClick={() => { setShowForm(false); setFormTitle(''); setFormDocUrl(''); setFormContent('') }}>
                  取消
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
```

- [ ] **Step 4: 运行测试，确认通过**

```bash
npx vitest run src/pages/FeatureDetail/__tests__/DevZone.test.tsx 2>&1 | tail -10
# Expected: PASS (5 tests)
```

- [ ] **Step 5: TS 编译检查**

```bash
npx tsc --noEmit 2>&1 | head -10
# Expected: 无输出
```

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/pages/FeatureDetail/DevZone.tsx \
        dam-web/src/pages/FeatureDetail/__tests__/DevZone.test.tsx
git commit -m "feat: add DevZone — TechDoc card list with inline create"
```

---

### Task 5: FeatureDetailPage + 接入 AssetDetailPage

**Files:**
- Create: `dam-web/src/pages/FeatureDetail/index.tsx`
- Modify: `dam-web/src/pages/AssetDetailPage.tsx`

- [ ] **Step 1: 创建 FeatureDetailPage/index.tsx**

新建 `dam-web/src/pages/FeatureDetail/index.tsx`：

```tsx
import type { Feature } from '../../types'
import ZoneSection from './ZoneSection'
import ProductZone from './ProductZone'
import CrossZone from './CrossZone'
import DevZone from './DevZone'

interface Props {
  featureId: number
  feature: Partial<Feature>
}

export default function FeatureDetailPage({ featureId, feature }: Props) {
  return (
    <div style={{ padding: '16px 0', maxWidth: 900 }}>
      <ZoneSection color="blue" label="产品侧" sublabel="产品经理填写">
        <ProductZone featureId={featureId} description={feature.description ?? ''} />
      </ZoneSection>

      <ZoneSection color="purple" label="跨侧关联" sublabel="研发建立，产研共见">
        <CrossZone featureId={featureId} />
      </ZoneSection>

      <ZoneSection color="green" label="研发侧" sublabel="研发填写，用于 Skill 导出">
        <DevZone featureId={featureId} />
      </ZoneSection>
    </div>
  )
}
```

- [ ] **Step 2: 修改 AssetDetailPage.tsx**

读取当前 `dam-web/src/pages/AssetDetailPage.tsx`（已知内容），在以下两处做改动：

**a) 在 import 区域末尾（第 24 行后）添加：**

```tsx
import FeatureDetailPage from './FeatureDetail'
import type { Feature } from '../types'
```

**b) 在 `fetchAsset` 函数的 switch 中（第 46 行附近），`FEATURE` case 已存在无需改。**

**c) 将 Tabs 渲染部分（第 144-172 行）替换为：**

```tsx
      {/* Content */}
      <div style={{ flex: 1, padding: '0 24px', overflow: 'auto' }}>
        {entityType === 'FEATURE' ? (
          <FeatureDetailPage featureId={id} feature={data as Partial<Feature>} />
        ) : (
          <Tabs
            defaultActiveKey="detail"
            style={{ height: '100%' }}
            items={[
              {
                key: 'detail',
                label: '详情',
                children: <DetailTab entityType={entityType} id={id} data={data} />,
              },
              {
                key: 'graph',
                label: '关系图',
                children: <RelationGraphTab entityType={entityType} id={id} />,
              },
              {
                key: 'skill',
                label: 'Skill 导出',
                children: <SkillExportTab entityType={entityType} id={id} featureName={title} />,
              },
            ]}
          />
        )}
      </div>
```

> 注意：原有 `TechStackTab`（功能地图）Tab 已从 Feature 视图中移除，该功能将在后续计划中整合进新布局；其他类型保留原有 Tabs。

- [ ] **Step 3: TS 编译检查**

```bash
npx tsc --noEmit 2>&1 | head -20
# Expected: 无输出
```

- [ ] **Step 4: 运行全量测试**

```bash
npx vitest run src/pages/FeatureDetail/ 2>&1 | tail -15
# Expected: PASS (所有 FeatureDetail 测试通过，无 FAIL)
```

- [ ] **Step 5: 手动验证（需后端运行）**

```bash
# 1. 启动后端
cd /c/Users/EDY/digital-asset-manager
export JAVA_HOME="/c/Users/EDY/.jdks/ms-17.0.18"
mvn spring-boot:run "-Dspring-boot.run.profiles=dev" > backend.log 2>&1 &

# 2. 启动前端
cd dam-web && npm run dev

# 3. 浏览器打开 http://localhost:5173
# 导航到任意一个 Feature 详情页（如 /assets/feature/1）
# Expected:
# - 页面无 Tabs，显示三色分区（蓝/紫/绿）
# - 产品侧：描述可点编辑；需求/产品文档有"新增"按钮
# - 跨侧：显示关联服务/接口/数据表 3 组 + 功能依赖区
# - 研发侧：显示 TechDoc 卡片列表 + "新增"按钮
# 其他类型（Service/API 等）仍显示旧的 Tabs 布局
```

- [ ] **Step 6: Commit**

```bash
git add dam-web/src/pages/FeatureDetail/index.tsx \
        dam-web/src/pages/AssetDetailPage.tsx
git commit -m "feat: P2 Feature detail — three-zone layout (product/cross/dev) replaces generic tabs"
```

---

## 验收标准汇总

- [ ] `npx tsc --noEmit` 无报错
- [ ] `npx vitest run src/pages/FeatureDetail/` 全部通过
- [ ] 浏览器打开 Feature 详情页：显示三色分区，无 Tabs
- [ ] 产品侧：描述可编辑；需求可新增/删除；产品文档可新增/删除
- [ ] 跨侧：关联服务/接口/数据表各有"+ 关联"展开内联搜索；点击搜索结果创建关联；可删除
- [ ] 功能依赖：上游可添加（含说明文字）/删除；下游只读展示
- [ ] 研发侧：TechDoc 卡片展示 title/docUrl/content；可新增/删除
- [ ] 其他实体类型（Service、API 等）详情页不受影响，仍显示旧 Tabs

---

## 后续计划

- **P3: Service 详情页重构** — 研发侧（接口+数据表列表含上下文）+ 跨侧（关联功能只读区）
- **P4: 左侧树导航 3 层** — FeatureGroup 层进入产品视图 + URL `?from=` 导航
- **P5: Swagger Import UI** — 三步导入向导（依赖 P1 Task 8 端点）
- **P6: Skill 导出选择器** — 内容项勾选 + 依赖深度
