import { useState } from 'react'
import { Button, Input, Spin, message } from 'antd'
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
