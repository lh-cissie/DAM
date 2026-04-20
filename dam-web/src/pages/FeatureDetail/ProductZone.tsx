import { useState, useRef } from 'react'
import { Button, Input, Spin, message, Checkbox, Select, Modal } from 'antd'
import { PlusOutlined, DeleteOutlined, LinkOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listRequirements, createRequirement, deleteRequirement,
  patchRequirement,
  listDocuments, createDocument, deleteDocument,
  updateFeature,
} from '../../api/assets'
import type { Requirement } from '../../types'

interface Props {
  featureId: number
  description: string
}

const PRIORITY_COLOR: Record<string, string> = {
  P0: '#ef4444', P1: '#f97316', P2: '#9ca3af',
}

function RequirementCard({
  req,
  selectedIds,
  setSelectedIds,
  onDelete,
}: {
  req: Requirement
  selectedIds: number[]
  setSelectedIds: (ids: number[]) => void
  onDelete: (id: number) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [content, setContent] = useState(req.content || '')
  const qc = useQueryClient()

  const patch = (data: Partial<Pick<Requirement, 'status' | 'priority' | 'content' | 'sourceUrl' | 'title'>>) =>
    patchRequirement(req.id, data).then(() =>
      qc.invalidateQueries({ queryKey: ['requirements', req.featureId] })
    )

  return (
    <div style={{
      position: 'relative', padding: '10px 12px', background: '#fff',
      border: '1px solid #e5e7eb', borderRadius: 8,
    }}>
      <Checkbox
        style={{ position: 'absolute', top: 8, left: 8 }}
        checked={selectedIds.includes(req.id)}
        onChange={e => setSelectedIds(
          e.target.checked ? [...selectedIds, req.id] : selectedIds.filter(i => i !== req.id)
        )}
      />
      {/* 顶部行 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 24, marginBottom: 6 }}>
        <span style={{
          background: PRIORITY_COLOR[req.priority] ?? '#9ca3af',
          color: '#fff', borderRadius: 4, padding: '0 5px', fontSize: 11, fontWeight: 700,
        }}>{req.priority}</span>
        <Select
          size="small" value={req.status} style={{ width: 90 }}
          onChange={val => patch({ status: val })}
          options={[
            { value: 'TODO', label: '待办' },
            { value: 'IN_PROGRESS', label: '进行中' },
            { value: 'DONE', label: '已完成' },
          ]}
        />
        <Button
          type="text" size="small" danger icon={<DeleteOutlined />}
          style={{ marginLeft: 'auto' }}
          onClick={() => Modal.confirm({ title: '确认删除此需求？', onOk: () => onDelete(req.id) })}
        />
      </div>
      {/* 标题 */}
      <div style={{ fontWeight: 600, fontSize: 13, marginLeft: 24, marginBottom: 4 }}>{req.title}</div>
      {/* 底部行 */}
      <div style={{ display: 'flex', gap: 12, marginLeft: 24 }}>
        {req.sourceUrl && (
          <a href={req.sourceUrl} target="_blank" rel="noreferrer" title="来源链接"
            style={{ fontSize: 12, color: '#6b7280' }}>
            <LinkOutlined /> 来源
          </a>
        )}
        {req.content && (
          <span
            style={{ fontSize: 12, color: '#6b7280', cursor: 'pointer' }}
            onClick={() => setExpanded(!expanded)}
          >{expanded ? '收起 ▲' : '展开详情 ▼'}</span>
        )}
      </div>
      {expanded && (
        <Input.TextArea
          value={content}
          onChange={e => setContent(e.target.value)}
          onBlur={() => patch({ content })}
          autoSize={{ minRows: 2 }}
          style={{ marginTop: 8, marginLeft: 24 }}
        />
      )}
    </div>
  )
}

export default function ProductZone({ featureId, description }: Props) {
  const qc = useQueryClient()

  // Description edit state
  const [editingDesc, setEditingDesc] = useState(false)
  const [descDraft, setDescDraft] = useState('')

  // Requirements inline form
  const [showReqForm, setShowReqForm] = useState(false)
  const [reqTitle, setReqTitle] = useState('')
  const [newPriority, setNewPriority] = useState<'P0' | 'P1' | 'P2'>('P1')
  const [selectedReqIds, setSelectedReqIds] = useState<number[]>([])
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
    mutationFn: (title: string) => createRequirement({ title, content: '', featureId, priority: newPriority, status: 'TODO' }),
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
              <Button size="small" autoInsertSpace={false} onClick={() => setEditingDesc(false)}>取消</Button>
              <Button
                size="small" type="primary"
                autoInsertSpace={false}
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
        {/* 标题行：全选 + 批量删除 + 新建 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Checkbox
              checked={selectedReqIds.length === requirements.length && requirements.length > 0}
              indeterminate={selectedReqIds.length > 0 && selectedReqIds.length < requirements.length}
              onChange={e => setSelectedReqIds(e.target.checked ? requirements.map(r => r.id) : [])}
            />
            <span style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              需求 {requirements.length > 0 && <span style={{ color: '#3B82F6' }}>({requirements.length})</span>}
            </span>
            {selectedReqIds.length > 0 && (
              <Button danger size="small" onClick={() => Modal.confirm({
                title: `确认删除选中的 ${selectedReqIds.length} 条需求？`,
                onOk: async () => {
                  await Promise.all(selectedReqIds.map(id => deleteRequirement(id)))
                  setSelectedReqIds([])
                  qc.invalidateQueries({ queryKey: ['requirements', featureId] })
                },
              })}>删除选中({selectedReqIds.length})</Button>
            )}
          </div>
          <Button
            size="small" type="text" icon={<PlusOutlined />}
            onClick={() => { setShowReqForm(true); setTimeout(() => reqInputRef.current?.focus(), 50) }}
          >新增</Button>
        </div>

        {reqLoading ? <Spin size="small" /> : (
          <>
            {requirements.length === 0 && !showReqForm && (
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无需求</div>
            )}
            {/* 卡片网格 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {requirements.map(req => (
                <RequirementCard
                  key={req.id} req={req}
                  selectedIds={selectedReqIds} setSelectedIds={setSelectedReqIds}
                  onDelete={id => delReqMutation.mutate(id)}
                />
              ))}
            </div>
            {showReqForm && (
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <Select
                  size="small" value={newPriority} style={{ width: 72 }}
                  options={[{ value: 'P0', label: 'P0' }, { value: 'P1', label: 'P1' }, { value: 'P2', label: 'P2' }]}
                  onChange={val => setNewPriority(val)}
                />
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
                  autoInsertSpace={false}
                  loading={addReqMutation.isPending}
                  disabled={!reqTitle.trim()}
                  onClick={() => { if (reqTitle.trim()) addReqMutation.mutate(reqTitle.trim()) }}
                >保存</Button>
                <Button size="small" autoInsertSpace={false} onClick={() => { setShowReqForm(false); setReqTitle('') }}>取消</Button>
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
                    autoInsertSpace={false}
                    loading={addDocMutation.isPending}
                    disabled={!docTitle.trim() || !docUrl.trim()}
                    onClick={() => addDocMutation.mutate()}
                  >保存</Button>
                  <Button size="small" autoInsertSpace={false} onClick={() => { setShowDocForm(false); setDocTitle(''); setDocUrl('') }}>取消</Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
