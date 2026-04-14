import { useState, useRef, useCallback, useEffect } from 'react'
import { Button, Input, Select, Modal, Form, message, Divider, Tooltip, Badge, Tag } from 'antd'
import { PlusOutlined, ArrowRightOutlined, ArrowLeftOutlined, CloseOutlined } from '@ant-design/icons'
import MDEditor from '@uiw/react-md-editor'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type { EntityType, AssetRelation, RelationType } from '../../types'
import {
  updateProductLine,
  updateApplication,
  updateFeature,
  updatePage,
  updateRequirement,
  updateDomain,
  updateService,
  updateApi,
  updateDbTable,
  updateTechDoc,
  updateCodePath,
  listRelations,
  createRelation,
  deleteRelation,
  getProductLine,
  getApplication,
  getFeature,
  getPage,
  getRequirement,
  getDomain,
  getService,
  getApi,
  getDbTable,
  getTechDoc,
  getCodePath,
  search,
} from '../../api/assets'
import { ENTITY_COLORS } from '../../constants/entityColors'

type AssetData = Record<string, unknown>

async function fetchAssetName(entityType: EntityType, id: number): Promise<string> {
  try {
    const data = await (async () => {
      switch (entityType) {
        case 'PRODUCT_LINE': return getProductLine(id)
        case 'APPLICATION': return getApplication(id)
        case 'FEATURE': return getFeature(id)
        case 'PAGE': return getPage(id)
        case 'REQUIREMENT': return getRequirement(id)
        case 'DOMAIN': return getDomain(id)
        case 'SERVICE': return getService(id)
        case 'API': return getApi(id)
        case 'DB_TABLE': return getDbTable(id)
        case 'TECH_DOC': return getTechDoc(id)
        case 'CODE_PATH': return getCodePath(id)
        default: return null
      }
    })()
    if (!data) return `${entityType} #${id}`
    return (data as unknown as Record<string, unknown>).name as string
      || (data as unknown as Record<string, unknown>).title as string
      || `${entityType} #${id}`
  } catch {
    return `${entityType} #${id}`
  }
}

const ENTITY_TYPE_LABEL: Partial<Record<EntityType, string>> = {
  PRODUCT_LINE: '产品线', APPLICATION: '应用', FEATURE: '特性', PAGE: '页面',
  REQUIREMENT: '需求', DOMAIN: '领域', SERVICE: '服务', API: '接口',
  DB_TABLE: '数据表', TECH_DOC: '文档', CODE_PATH: '代码路径',
}

function RelationItem({
  entityType, entityId, relationType, note, closable, onClose, direction,
}: {
  entityType: EntityType
  entityId: number
  relationType: string
  note?: string
  closable?: boolean
  onClose?: () => void
  direction: 'out' | 'in'
}) {
  const navigate = useNavigate()
  const { data: name } = useQuery({
    queryKey: ['asset-name', entityType, entityId],
    queryFn: () => fetchAssetName(entityType, entityId),
    staleTime: 60_000,
  })

  const routeType = entityType.toLowerCase()
  const label = ENTITY_TYPE_LABEL[entityType] ?? entityType

  return (
    <div
      style={{
        padding: '8px 12px',
        marginBottom: 6,
        background: '#fff',
        border: '1px solid var(--dam-content-border)',
        borderRadius: 'var(--dam-radius-md)',
        borderLeft: '3px solid var(--dam-accent)',
        transition: 'var(--dam-transition-fast)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
      onClick={() => navigate(`/assets/${routeType}/${entityId}`)}
    >
      <Tooltip title={note}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 4, overflow: 'hidden' }}>
          <span style={{
            display: 'inline-block', width: 8, height: 8, borderRadius: 4, flexShrink: 0,
            background: ENTITY_COLORS[entityType] ?? '#ccc',
          }} />
          <span style={{ fontSize: 11, color: '#8c8c8c', flexShrink: 0 }}>{label}</span>
          <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name ?? `#${entityId}`}</span>
          <span style={{ fontSize: 10, color: '#8c8c8c', flexShrink: 0 }}>[{RELATION_TYPE_LABEL[relationType as RelationType] ?? relationType}]</span>
        </span>
      </Tooltip>
      {closable && onClose && (
        <CloseOutlined
          style={{ fontSize: 10, color: '#8c8c8c', flexShrink: 0, marginLeft: 8 }}
          onClick={e => { e.stopPropagation(); onClose() }}
        />
      )}
    </div>
  )
}

interface Props {
  entityType: EntityType
  id: number
  data: AssetData
}

async function updateAsset(entityType: EntityType, id: number, data: AssetData): Promise<AssetData> {
  switch (entityType) {
    case 'PRODUCT_LINE': return updateProductLine(id, data) as unknown as Promise<AssetData>
    case 'APPLICATION': return updateApplication(id, data) as unknown as Promise<AssetData>
    case 'FEATURE': return updateFeature(id, data) as unknown as Promise<AssetData>
    case 'PAGE': return updatePage(id, data) as unknown as Promise<AssetData>
    case 'REQUIREMENT': return updateRequirement(id, data) as unknown as Promise<AssetData>
    case 'DOMAIN': return updateDomain(id, data) as unknown as Promise<AssetData>
    case 'SERVICE': return updateService(id, data) as unknown as Promise<AssetData>
    case 'API': return updateApi(id, data) as unknown as Promise<AssetData>
    case 'DB_TABLE': return updateDbTable(id, data) as unknown as Promise<AssetData>
    case 'TECH_DOC': return updateTechDoc(id, data) as unknown as Promise<AssetData>
    case 'CODE_PATH': return updateCodePath(id, data) as unknown as Promise<AssetData>
    default: throw new Error('Unknown type')
  }
}

const RELATION_TYPES: RelationType[] = [
  'CALLS', 'DEPENDS_ON', 'READS', 'WRITES', 'OWNS', 'MAPPED_TO', 'DEFINES', 'DESCRIBES',
]

const RELATION_TYPE_LABEL: Record<RelationType, string> = {
  CALLS:      '调用',
  DEPENDS_ON: '依赖',
  READS:      '读取',
  WRITES:     '写入',
  OWNS:       '拥有',
  MAPPED_TO:  '映射到',
  DEFINES:    '定义',
  DESCRIBES:  '描述文档',
}

const ENTITY_TYPES: EntityType[] = [
  'PRODUCT_LINE', 'APPLICATION', 'FEATURE', 'PAGE', 'REQUIREMENT',
  'DOMAIN', 'SERVICE', 'API', 'DB_TABLE', 'TECH_DOC', 'CODE_PATH',
]

function RelationsPanel({ entityType, id }: { entityType: EntityType; id: number }) {
  const qc = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [addForm] = Form.useForm()
  const [searchOpts, setSearchOpts] = useState<Array<{ value: number; label: React.ReactNode }>>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout>>()
  const selectedTargetType = Form.useWatch('targetType', addForm) as EntityType | undefined

  useEffect(() => {
    setSearchOpts([])
    addForm.setFieldValue('targetId', undefined)
  }, [selectedTargetType, addForm])

  const handleSearchTarget = useCallback((q: string) => {
    if (!q || !selectedTargetType) { setSearchOpts([]); return }
    clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const res = await search(q)
        const filtered = res.results.filter(r => r.entityType === selectedTargetType)
        setSearchOpts(filtered.map(r => ({
          value: r.id,
          label: (
            <span>
              <span style={{
                display: 'inline-block', width: 8, height: 8, borderRadius: 4,
                background: ENTITY_COLORS[r.entityType] ?? '#ccc', marginRight: 6,
              }} />
              {r.name} <span style={{ color: '#8c8c8c', fontSize: 11 }}>#{r.id}</span>
            </span>
          ),
        })))
      } catch { /* ignore */ } finally { setSearchLoading(false) }
    }, 300)
  }, [selectedTargetType])

  const { data: outRelations = [] } = useQuery({
    queryKey: ['relations-out', entityType, id],
    queryFn: () => listRelations({ sourceType: entityType, sourceId: id }),
  })

  const { data: inRelations = [] } = useQuery({
    queryKey: ['relations-in', entityType, id],
    queryFn: () => listRelations({ targetType: entityType, targetId: id }),
  })

  const deleteMutation = useMutation({
    mutationFn: (relId: number) => deleteRelation(relId),
    onSuccess: () => {
      message.success('关系已删除')
      qc.invalidateQueries({ queryKey: ['relations-out', entityType, id] })
    },
    onError: () => message.error('删除失败'),
  })

  const createMutation = useMutation({
    mutationFn: (data: Partial<AssetRelation>) => createRelation(data),
    onSuccess: () => {
      message.success('关系已添加')
      qc.invalidateQueries({ queryKey: ['relations-out', entityType, id] })
      setAddOpen(false)
      addForm.resetFields()
    },
    onError: () => message.error('添加失败'),
  })

  // Group outgoing relations by type
  const grouped: Record<string, AssetRelation[]> = {}
  for (const r of outRelations) {
    if (!grouped[r.relationType]) grouped[r.relationType] = []
    grouped[r.relationType].push(r)
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontWeight: 600 }}>关联关系</span>
        <Button size="small" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
          添加
        </Button>
      </div>

      {Object.entries(grouped).length === 0 && inRelations.length === 0 && (
        <div style={{ color: '#8c8c8c', fontSize: 13 }}>暂无关联关系</div>
      )}

      {/* Outgoing relations */}
      {Object.entries(grouped).map(([type, rels]) => (
        <div key={type} style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <ArrowRightOutlined />
            <span>{RELATION_TYPE_LABEL[type as RelationType] ?? type}</span>
            <Badge count={rels.length} size="small" style={{ background: '#e6f4ff', color: '#1677ff', boxShadow: 'none' }} />
          </div>
          <div>
            {rels.map(r => (
              <RelationItem
                key={r.id}
                entityType={r.targetType}
                entityId={r.targetId}
                relationType={r.relationType}
                note={r.note}
                closable
                onClose={() => deleteMutation.mutate(r.id)}
                direction="out"
              />
            ))}
          </div>
        </div>
      ))}

      {/* Incoming relations */}
      {inRelations.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <ArrowLeftOutlined />
            <span>被引用</span>
            <Tag color="blue" style={{ fontSize: 11, padding: '0 4px', lineHeight: '18px', margin: 0 }}>{inRelations.length}</Tag>
          </div>
          <div>
            {inRelations.map(r => (
              <RelationItem
                key={r.id}
                entityType={r.sourceType}
                entityId={r.sourceId}
                relationType={r.relationType}
                note={r.note}
                direction="in"
              />
            ))}
          </div>
        </div>
      )}

      <Modal
        title="添加关系"
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        onOk={() => addForm.submit()}
        confirmLoading={createMutation.isPending}
        destroyOnClose
      >
        <Form
          form={addForm}
          layout="vertical"
          onFinish={(values) =>
            createMutation.mutate({
              sourceType: entityType,
              sourceId: id,
              ...values,
            })
          }
        >
          <Form.Item name="relationType" label="关系类型" rules={[{ required: true }]}>
            <Select options={RELATION_TYPES.map(t => ({ value: t, label: `${RELATION_TYPE_LABEL[t]}（${t}）` }))} />
          </Form.Item>
          <Form.Item name="targetType" label="目标类型" rules={[{ required: true }]}>
            <Select
              options={ENTITY_TYPES.map(t => ({ value: t, label: `${ENTITY_TYPE_LABEL[t] ?? t}（${t}）` }))}
              onChange={() => { setSearchOpts([]); addForm.setFieldValue('targetId', undefined) }}
            />
          </Form.Item>
          <Form.Item name="targetId" label="目标资产" rules={[{ required: true, message: '请搜索并选择目标资产' }]}>
            <Select
              showSearch
              filterOption={false}
              loading={searchLoading}
              onSearch={handleSearchTarget}
              options={searchOpts}
              placeholder={selectedTargetType ? '输入名称搜索...' : '请先选择目标类型'}
              disabled={!selectedTargetType}
              notFoundContent={searchLoading ? '搜索中...' : '未找到匹配资产，请输入关键字'}
            />
          </Form.Item>
          <Form.Item name="note" label="备注">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default function DetailTab({ entityType, id, data }: Props) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<AssetData>({})
  const [implNotes, setImplNotes] = useState<string | undefined>(data.implNotes as string | undefined)
  const [mdContent, setMdContent] = useState<string | undefined>(data.content as string | undefined)

  const startEdit = () => {
    setDraft({ ...data })
    setImplNotes(data.implNotes as string | undefined)
    setMdContent(data.content as string | undefined)
    setEditing(true)
  }

  const cancelEdit = () => {
    setEditing(false)
    setDraft({})
  }

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: AssetData = {
        ...draft,
        ...(implNotes !== undefined ? { implNotes } : {}),
        ...(mdContent !== undefined ? { content: mdContent } : {}),
      }
      return updateAsset(entityType, id, payload)
    },
    onSuccess: () => {
      message.success('已保存')
      setEditing(false)
      qc.invalidateQueries({ queryKey: ['asset', entityType, id] })
    },
    onError: () => message.error('保存失败'),
  })

  const renderField = (key: string, label: string) => {
    const val = editing ? (draft[key] as string ?? '') : (data[key] as string ?? '')
    if (!editing) {
      return (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 2 }}>{label}</div>
          <div style={{ fontSize: 14 }}>{val || <span style={{ color: '#bfbfbf' }}>—</span>}</div>
        </div>
      )
    }
    return (
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 2 }}>{label}</div>
        <Input
          value={val}
          onChange={e => setDraft(prev => ({ ...prev, [key]: e.target.value }))}
        />
      </div>
    )
  }

  const hasImplNotes = 'implNotes' in data
  const hasContent = 'content' in data
  const hasTechConstraints = 'techConstraints' in data

  return (
    <div style={{ display: 'flex', gap: 24, padding: '16px 0' }}>
      {/* Left column: basic fields */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16, gap: 8 }}>
          {editing ? (
            <>
              <Button onClick={cancelEdit}>取消</Button>
              <Button type="primary" onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
                保存
              </Button>
            </>
          ) : (
            <Button onClick={startEdit}>编辑</Button>
          )}
        </div>

        {'name' in data && renderField('name', '名称')}
        {'title' in data && renderField('title', '标题')}
        {'description' in data && renderField('description', '描述')}
        {'httpMethod' in data && renderField('httpMethod', 'HTTP 方法')}
        {'path' in data && renderField('path', '路径')}
        {'routePath' in data && renderField('routePath', '页面路由')}
        {'repoUrl' in data && renderField('repoUrl', '仓库地址')}
        {'repoName' in data && renderField('repoName', '仓库名称')}
        {'filePath' in data && renderField('filePath', '文件路径')}
        {'sourceUrl' in data && renderField('sourceUrl', '来源链接')}

        {hasTechConstraints && (
          <>
            <Divider style={{ margin: '12px 0' }} />
            <div style={{ marginBottom: 8, fontSize: 12, color: '#8c8c8c' }}>技术约束</div>
            <pre
              style={{
                background: '#f5f5f5',
                padding: 8,
                borderRadius: 4,
                fontSize: 13,
                overflow: 'auto',
                maxHeight: 200,
              }}
            >
              {(data.techConstraints as string) || '—'}
            </pre>
          </>
        )}

        {hasImplNotes && (
          <>
            <Divider style={{ margin: '12px 0' }} />
            <div style={{ marginBottom: 8, fontSize: 12, color: '#8c8c8c' }}>实现笔记</div>
            {editing ? (
              <MDEditor
                value={implNotes}
                onChange={v => setImplNotes(v)}
                height={200}
              />
            ) : (
              <MDEditor.Markdown
                source={implNotes || ''}
                style={{ background: 'transparent', fontSize: 13 }}
              />
            )}
          </>
        )}

        {hasContent && (
          <>
            <Divider style={{ margin: '12px 0' }} />
            <div style={{ marginBottom: 8, fontSize: 12, color: '#8c8c8c' }}>内容</div>
            {editing ? (
              <MDEditor
                value={mdContent}
                onChange={v => setMdContent(v)}
                height={300}
              />
            ) : (
              <MDEditor.Markdown
                source={mdContent || ''}
                style={{ background: 'transparent', fontSize: 13 }}
              />
            )}
          </>
        )}

        {'ddl' in data && (
          <>
            <Divider style={{ margin: '12px 0' }} />
            <div style={{ marginBottom: 8, fontSize: 12, color: '#8c8c8c' }}>DDL</div>
            <pre
              style={{
                background: '#f5f5f5',
                padding: 8,
                borderRadius: 4,
                fontSize: 13,
                overflow: 'auto',
                maxHeight: 300,
              }}
            >
              {(data.ddl as string) || '—'}
            </pre>
          </>
        )}
      </div>

      {/* Right column: relations */}
      <div style={{ width: 320, flexShrink: 0 }}>
        <RelationsPanel entityType={entityType} id={id} />
      </div>
    </div>
  )
}
