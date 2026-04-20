import { useState, useEffect } from 'react'
import { Card, Tabs, Button, Empty, message, Spin, Tag } from 'antd'
import { DownloadOutlined, FileTextOutlined } from '@ant-design/icons'
import JSZip from 'jszip'
import { skillApi, downloadBlob } from '../../api/skill'
import type { SkillPreview } from '../../api/skill'

interface Props {
  featureIds: number[]
}

export default function PreviewPanel({ featureIds }: Props) {
  const [activeId, setActiveId] = useState<number | null>(null)
  const [previews, setPreviews] = useState<Record<number, SkillPreview>>({})
  const [loading, setLoading] = useState(false)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (featureIds.length === 0) { setActiveId(null); return }
    if (!activeId || !featureIds.includes(activeId)) {
      setActiveId(featureIds[0])
    }
  }, [featureIds, activeId])

  useEffect(() => {
    if (!activeId || previews[activeId]) return
    setLoading(true)
    skillApi.preview(activeId)
      .then(data => setPreviews(p => ({ ...p, [activeId]: data })))
      .catch(() => message.error('加载预览失败'))
      .finally(() => setLoading(false))
  }, [activeId, previews])

  const handleExportSingle = async (featureId: number) => {
    try {
      const resp = await skillApi.generate(featureId, {})
      downloadBlob(resp.data as Blob, `skill-feature-${featureId}.md`)
    } catch {
      message.error('导出失败')
    }
  }

  const handleBatchExport = async (ids: number[]) => {
    setExporting(true)
    try {
      const zip = new JSZip()
      const results = await Promise.all(
        ids.map(async id => {
          const resp = await skillApi.generate(id, {})
          const text = await (resp.data as Blob).text()
          return { id, text }
        })
      )
      results.forEach(({ id, text }) => zip.file(`skill-feature-${id}.md`, text))
      const zipBlob = await zip.generateAsync({ type: 'blob' })
      downloadBlob(zipBlob, `skills-export-${Date.now()}.zip`)
      message.success(`已导出 ${ids.length} 个 Skill 文件`)
    } catch {
      message.error('批量导出失败')
    } finally {
      setExporting(false)
    }
  }

  if (!featureIds.length) {
    return (
      <Card style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Empty
          image={<FileTextOutlined style={{ fontSize: 48, color: '#d1d5db' }} />}
          imageStyle={{ height: 60 }}
          description={
            <span style={{ color: '#9ca3af', fontSize: 13 }}>
              在左侧匹配并勾选 Feature，这里即时显示导出预览
            </span>
          }
        />
      </Card>
    )
  }

  const currentPreview = activeId ? previews[activeId] : null

  return (
    <Card
      style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
      bodyStyle={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: 0 }}
    >
      {/* 多 Feature 时 Tab 切换 */}
      {featureIds.length > 1 && (
        <Tabs
          activeKey={String(activeId)}
          onChange={k => setActiveId(Number(k))}
          items={featureIds.map(id => ({
            key: String(id),
            label: previews[id]?.featureName || `Feature #${id}`,
          }))}
          style={{ padding: '0 16px', borderBottom: '1px solid #f0f0f0' }}
          size="small"
        />
      )}

      {/* 预览内容 */}
      <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
        {loading ? (
          <div style={{ textAlign: 'center', paddingTop: 48 }}><Spin /></div>
        ) : currentPreview ? (
          <PreviewContent preview={currentPreview} />
        ) : null}
      </div>

      {/* 底部操作栏 */}
      <div style={{
        padding: '12px 16px', borderTop: '1px solid #f0f0f0',
        display: 'flex', justifyContent: 'flex-end', gap: 8,
        background: '#fafafa', flexShrink: 0,
      }}>
        <Button icon={<DownloadOutlined />} onClick={() => activeId && handleExportSingle(activeId)}>
          下载 Skill.md
        </Button>
        {featureIds.length > 1 && (
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            loading={exporting}
            onClick={() => handleBatchExport(featureIds)}
          >
            批量导出 ZIP ({featureIds.length})
          </Button>
        )}
      </div>
    </Card>
  )
}

function PreviewContent({ preview }: { preview: SkillPreview }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 16, fontWeight: 700, color: '#111827' }}>{preview.featureName}</div>

      {/* 接口 */}
      {preview.apis.length > 0 && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6 }}>
            接口 ({preview.apis.length})
          </div>
          {preview.apis.map(api => (
            <div key={api.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, padding: '4px 8px', background: '#f9fafb', borderRadius: 4, border: '1px solid #e5e7eb' }}>
              <Tag color="blue" style={{ fontSize: 10, margin: 0 }}>{api.httpMethod}</Tag>
              <code style={{ fontSize: 12 }}>{api.path}</code>
              {api.name && <span style={{ fontSize: 11, color: '#6b7280' }}>{api.name}</span>}
            </div>
          ))}
        </div>
      )}

      {/* 数据表 */}
      {preview.tables.length > 0 && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6 }}>
            数据表 ({preview.tables.length})
          </div>
          {preview.tables.map(t => (
            <div key={t.id} style={{ fontSize: 13, padding: '3px 8px', marginBottom: 3, background: '#fef3c7', borderRadius: 4, border: '1px solid #fde68a' }}>
              {t.name}
            </div>
          ))}
        </div>
      )}

      {/* 代码路径 */}
      {preview.codePaths.length > 0 && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6 }}>
            代码路径 ({preview.codePaths.length})
          </div>
          {preview.codePaths.map(cp => (
            <div key={cp.id} style={{ fontSize: 12, fontFamily: 'monospace', padding: '3px 8px', marginBottom: 3, background: '#f3f4f6', borderRadius: 4 }}>
              {cp.repoName}/{cp.filePath}
            </div>
          ))}
        </div>
      )}

      <div style={{ color: '#9ca3af', fontSize: 12 }}>
        需求数: {preview.requirementCount} · 关联服务数: {preview.serviceCount}
      </div>
    </div>
  )
}
