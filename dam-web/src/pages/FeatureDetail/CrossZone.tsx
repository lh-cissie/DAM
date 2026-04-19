import { useState, useRef, useCallback } from 'react'
import { Button, Input, Spin, message } from 'antd'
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
