import { useState, useCallback, useRef } from 'react'
import { Button, Modal, Select, message } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  listRelations,
  createRelation,
  deleteRelation,
  listRequirements,
  search,
  getPage,
  getRequirement,
  getService,
  getApi,
  getDbTable,
} from '../../api/assets'
import type { EntityType, AssetRelation } from '../../types'
import { ENTITY_COLORS } from '../../constants/entityColors'

// ─── 搜索 hook（每次调用独立状态）────────────────────────────────
type SearchOption = { value: number; label: React.ReactNode }

function useSearch(entityType: EntityType) {
  const [options, setOptions] = useState<SearchOption[]>([])
  const [loading, setLoading] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const onSearch = useCallback(
    (q: string) => {
      if (!q) { setOptions([]); return }
      clearTimeout(timer.current)
      timer.current = setTimeout(async () => {
        setLoading(true)
        try {
          const res = await search(q)
          const filtered = res.results.filter(r => r.entityType === entityType)
          setOptions(
            filtered.map(r => ({
              value: r.id,
              label: (
                <span>
                  <span style={{
                    display: 'inline-block', width: 7, height: 7, borderRadius: '50%',
                    background: ENTITY_COLORS[entityType] ?? '#ccc', marginRight: 6,
                  }} />
                  {r.name}
                  <span style={{ color: '#9ca3af', fontSize: 11 }}> #{r.id}</span>
                </span>
              ),
            }))
          )
        } catch { /* ignore */ } finally { setLoading(false) }
      }, 300)
    },
    [entityType]
  )

  return { options, loading, onSearch }
}

// ─── 资产卡片 ────────────────────────────────────────────────────
async function fetchName(entityType: EntityType, id: number): Promise<string> {
  try {
    const map = { PAGE: getPage, REQUIREMENT: getRequirement, SERVICE: getService, API: getApi, DB_TABLE: getDbTable }
    const fn = map[entityType as keyof typeof map]
    if (!fn) return `#${id}`
    const d = await fn(id) as unknown as Record<string, unknown>
    if (entityType === 'API') return `${d.httpMethod ?? ''} ${d.path ?? ''}`.trim()
    return (d.name as string) || (d.title as string) || `#${id}`
  } catch {
    return `#${id}`
  }
}

function AssetCard({ entityType, id }: { entityType: EntityType; id: number }) {
  const navigate = useNavigate()
  const { data: name } = useQuery({
    queryKey: ['asset-name', entityType, id],
    queryFn: () => fetchName(entityType, id),
    staleTime: 60_000,
  })
  const color = ENTITY_COLORS[entityType] ?? '#94a3b8'

  return (
    <div
      onClick={() => navigate(`/assets/${entityType.toLowerCase()}/${id}`)}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '4px 12px', margin: '0 6px 6px 0',
        background: '#fff',
        border: `1px solid ${color}44`,
        borderRadius: 20, cursor: 'pointer', fontSize: 13,
        transition: 'all 0.15s ease',
        boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.boxShadow = `0 2px 10px ${color}44`
        e.currentTarget.style.borderColor = color
      }}
      onMouseLeave={e => {
        e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.06)'
        e.currentTarget.style.borderColor = `${color}44`
      }}
    >
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0, display: 'inline-block' }} />
      <span style={{ fontWeight: 500, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {name ?? `#${id}`}
      </span>
    </div>
  )
}

// ─── 分组标题 ────────────────────────────────────────────────────
function Section({
  title, accentColor, children, empty,
}: {
  title: string; accentColor: string; children?: React.ReactNode; empty: boolean
}) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
        <span style={{ width: 3, height: 14, background: accentColor, borderRadius: 2, display: 'inline-block', flexShrink: 0 }} />
        <span style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>{title}</span>
      </div>
      {empty
        ? <span style={{ fontSize: 12, color: '#9ca3af', paddingLeft: 10 }}>暂无</span>
        : <div style={{ display: 'flex', flexWrap: 'wrap', paddingLeft: 10 }}>{children}</div>}
    </div>
  )
}

// ─── 弹窗内搜索行 ────────────────────────────────────────────────
function ConfigRow({
  label, accentColor, values, onChange,
  searchOpts, searchLoading, onSearch,
}: {
  label: string
  accentColor: string
  values: number[]
  onChange: (v: number[]) => void
  searchOpts: SearchOption[]
  searchLoading: boolean
  onSearch: (q: string) => void
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
      <div style={{
        width: 84, paddingTop: 5, fontSize: 13, color: '#374151',
        flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <span style={{ width: 3, height: 12, background: accentColor, borderRadius: 2, display: 'inline-block', flexShrink: 0 }} />
        {label}
      </div>
      <Select
        mode="multiple"
        showSearch
        filterOption={false}
        value={values}
        onChange={onChange}
        onSearch={onSearch}
        options={searchOpts}
        loading={searchLoading}
        placeholder={`搜索${label}...`}
        notFoundContent={searchLoading ? '搜索中...' : '输入名称搜索'}
        style={{ flex: 1 }}
      />
    </div>
  )
}

// ─── 技术栈表单类型 ───────────────────────────────────────────────
interface StackForm {
  pages: number[]
  services: number[]
  apis: number[]
  dbTables: number[]
  upstreams: number[]
  downstreams: number[]
}

// ─── 主组件 ──────────────────────────────────────────────────────
interface Props {
  featureId: number
}

export default function TechStackTab({ featureId }: Props) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<StackForm>({ pages: [], services: [], apis: [], dbTables: [], upstreams: [], downstreams: [] })
  const [saving, setSaving] = useState(false)

  // 独立搜索状态，避免多个 SERVICE 选择器相互干扰
  const pageSearch = useSearch('PAGE')
  const serviceSearch = useSearch('SERVICE')
  const apiSearch = useSearch('API')
  const dbSearch = useSearch('DB_TABLE')
  const upstreamSearch = useSearch('SERVICE')
  const downstreamSearch = useSearch('SERVICE')

  // 需求（层级关系，不通过 Relation）
  const { data: requirements = [] } = useQuery({
    queryKey: ['requirements', featureId],
    queryFn: () => listRequirements({ featureId, size: 200 }).then(r => r.content),
    staleTime: 30_000,
  })

  // 所有 FEATURE 出发的 Relation
  const { data: relations = [] } = useQuery({
    queryKey: ['tech-stack', featureId],
    queryFn: () => listRelations({ sourceType: 'FEATURE', sourceId: featureId }),
    staleTime: 30_000,
  })

  // 按语义分组
  const descPages     = relations.filter(r => r.relationType === 'DESCRIBES'  && r.targetType === 'PAGE')
  const descServices  = relations.filter(r => r.relationType === 'DESCRIBES'  && r.targetType === 'SERVICE')
  const descApis      = relations.filter(r => r.relationType === 'DESCRIBES'  && r.targetType === 'API')
  const descTables    = relations.filter(r => r.relationType === 'DESCRIBES'  && r.targetType === 'DB_TABLE')
  const upstreams     = relations.filter(r => r.relationType === 'DEPENDS_ON' && r.targetType === 'SERVICE')
  const downstreams   = relations.filter(r => r.relationType === 'CALLS'      && r.targetType === 'SERVICE')

  const openConfig = () => {
    setForm({
      pages:      descPages.map(r => r.targetId),
      services:   descServices.map(r => r.targetId),
      apis:       descApis.map(r => r.targetId),
      dbTables:   descTables.map(r => r.targetId),
      upstreams:  upstreams.map(r => r.targetId),
      downstreams: downstreams.map(r => r.targetId),
    })
    setOpen(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      type Dim = { current: AssetRelation[]; next: number[]; relationType: AssetRelation['relationType']; targetType: EntityType }
      const dims: Dim[] = [
        { current: descPages,    next: form.pages,      relationType: 'DESCRIBES',  targetType: 'PAGE' },
        { current: descServices, next: form.services,   relationType: 'DESCRIBES',  targetType: 'SERVICE' },
        { current: descApis,     next: form.apis,        relationType: 'DESCRIBES',  targetType: 'API' },
        { current: descTables,   next: form.dbTables,   relationType: 'DESCRIBES',  targetType: 'DB_TABLE' },
        { current: upstreams,    next: form.upstreams,  relationType: 'DEPENDS_ON', targetType: 'SERVICE' },
        { current: downstreams,  next: form.downstreams, relationType: 'CALLS',     targetType: 'SERVICE' },
      ]
      const toDelete: number[] = []
      const toCreate: Partial<AssetRelation>[] = []
      for (const dim of dims) {
        dim.current.filter(r => !dim.next.includes(r.targetId)).forEach(r => toDelete.push(r.id))
        dim.next.filter(id => !dim.current.find(r => r.targetId === id)).forEach(id =>
          toCreate.push({ sourceType: 'FEATURE', sourceId: featureId, relationType: dim.relationType, targetType: dim.targetType, targetId: id })
        )
      }
      await Promise.all([
        ...toDelete.map(id => deleteRelation(id)),
        ...toCreate.map(rel => createRelation(rel)),
      ])
      message.success('技术栈已更新')
      qc.invalidateQueries({ queryKey: ['tech-stack', featureId] })
      setOpen(false)
    } catch {
      message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ padding: '24px 0' }}>
      {/* 配置按钮 */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
        <Button icon={<PlusOutlined />} onClick={openConfig}>配置功能地图</Button>
      </div>

      {/* 双栏布局 */}
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
        {/* 产品侧 */}
        <div style={{
          flex: 1, minWidth: 0, background: '#FAFAF9',
          border: '1px solid #E7E5E4', borderRadius: 12, padding: '20px 20px 8px',
        }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#292524', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 4, height: 16, background: '#8B5CF6', borderRadius: 2, display: 'inline-block' }} />
            产品侧
          </div>
          <Section title="需求" accentColor="#8B5CF6" empty={requirements.length === 0}>
            {requirements.map(r => <AssetCard key={r.id} entityType="REQUIREMENT" id={r.id} />)}
          </Section>
          <Section title="页面" accentColor="#EC4899" empty={descPages.length === 0}>
            {descPages.map(r => <AssetCard key={r.id} entityType="PAGE" id={r.targetId} />)}
          </Section>
        </div>

        {/* 研发侧 */}
        <div style={{
          flex: 2, minWidth: 0, background: '#F0F9FF',
          border: '1px solid #BAE6FD', borderRadius: 12, padding: '20px 20px 8px',
        }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#0c4a6e', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 4, height: 16, background: '#0EA5E9', borderRadius: 2, display: 'inline-block' }} />
            研发侧
          </div>
          <Section title="关联服务" accentColor="#10B981" empty={descServices.length === 0}>
            {descServices.map(r => <AssetCard key={r.id} entityType="SERVICE" id={r.targetId} />)}
          </Section>
          <Section title="核心接口" accentColor="#F59E0B" empty={descApis.length === 0}>
            {descApis.map(r => <AssetCard key={r.id} entityType="API" id={r.targetId} />)}
          </Section>
          <Section title="核心数据表" accentColor="#EF4444" empty={descTables.length === 0}>
            {descTables.map(r => <AssetCard key={r.id} entityType="DB_TABLE" id={r.targetId} />)}
          </Section>

          {(upstreams.length > 0 || downstreams.length > 0) && (
            <div style={{ borderTop: '1px dashed #BAE6FD', paddingTop: 14, marginTop: 4 }}>
              {upstreams.length > 0 && (
                <Section title="上游服务" accentColor="#6366F1" empty={false}>
                  {upstreams.map(r => <AssetCard key={r.id} entityType="SERVICE" id={r.targetId} />)}
                </Section>
              )}
              {downstreams.length > 0 && (
                <Section title="下游服务" accentColor="#06B6D4" empty={false}>
                  {downstreams.map(r => <AssetCard key={r.id} entityType="SERVICE" id={r.targetId} />)}
                </Section>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 配置弹窗 */}
      <Modal
        title="配置功能地图"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={handleSave}
        confirmLoading={saving}
        width={560}
        destroyOnClose
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '12px 0' }}>
          <div style={{ padding: '12px', background: '#f6f8fb', borderRadius: 6, fontSize: 13, color: '#0c4a6e', borderLeft: '3px solid #0EA5E9' }}>
            💡 产品侧需求会自动从特性的子层级加载；页面需要手动配置关联。
          </div>
          <ConfigRow label="关联页面"   accentColor="#EC4899" values={form.pages}      onChange={v => setForm(f => ({ ...f, pages: v }))}
            searchOpts={pageSearch.options} searchLoading={pageSearch.loading} onSearch={pageSearch.onSearch} />
          <ConfigRow label="关联服务"   accentColor="#10B981" values={form.services}   onChange={v => setForm(f => ({ ...f, services: v }))}
            searchOpts={serviceSearch.options} searchLoading={serviceSearch.loading} onSearch={serviceSearch.onSearch} />
          <ConfigRow label="核心接口"   accentColor="#F59E0B" values={form.apis}       onChange={v => setForm(f => ({ ...f, apis: v }))}
            searchOpts={apiSearch.options} searchLoading={apiSearch.loading} onSearch={apiSearch.onSearch} />
          <ConfigRow label="核心数据表" accentColor="#EF4444" values={form.dbTables}  onChange={v => setForm(f => ({ ...f, dbTables: v }))}
            searchOpts={dbSearch.options} searchLoading={dbSearch.loading} onSearch={dbSearch.onSearch} />
          <div style={{ borderTop: '1px solid #f0f0f0', margin: '4px 0' }} />
          <ConfigRow label="上游服务"   accentColor="#6366F1" values={form.upstreams}  onChange={v => setForm(f => ({ ...f, upstreams: v }))}
            searchOpts={upstreamSearch.options} searchLoading={upstreamSearch.loading} onSearch={upstreamSearch.onSearch} />
          <ConfigRow label="下游服务"   accentColor="#06B6D4" values={form.downstreams} onChange={v => setForm(f => ({ ...f, downstreams: v }))}
            searchOpts={downstreamSearch.options} searchLoading={downstreamSearch.loading} onSearch={downstreamSearch.onSearch} />
        </div>
      </Modal>
    </div>
  )
}
