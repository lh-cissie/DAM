import React, { useState } from 'react'
import { Layout, Button, Space, Divider, message, Tooltip } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import MatchInputPanel from './MatchInputPanel'
import MatchResultPanel from './MatchResultPanel'
import SkillPreviewPanel from './SkillPreviewPanel'
import { MatchResponse, SkillPreview, skillApi, downloadBlob } from '../../api/skill'

const { Sider, Content } = Layout

const SkillExportPage: React.FC = () => {
  const [matchResult, setMatchResult] = useState<MatchResponse | null>(null)
  const [selectedFeatureId, setSelectedFeatureId] = useState<number | null>(null)
  const [preview, setPreview] = useState<SkillPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)

  const handleMatch = async (req: { text?: string; imageBase64?: string }) => {
    setLoading(true)
    try {
      const result = await skillApi.match(req)
      setMatchResult(result)
      // 自动选择推荐的 entry feature
      if (result.suggested_entry_feature_id) {
        await loadPreview(result.suggested_entry_feature_id)
      }
    } catch {
      message.error('AI 匹配失败')
    } finally {
      setLoading(false)
    }
  }

  const loadPreview = async (featureId: number) => {
    setSelectedFeatureId(featureId)
    setPreviewLoading(true)
    try {
      const data = await skillApi.preview(featureId)
      setPreview(data)
    } catch {
      message.error('加载预览失败')
    } finally {
      setPreviewLoading(false)
    }
  }

  const handleGenerate = async () => {
    if (!selectedFeatureId || !preview) return
    try {
      const resp = await skillApi.generate(selectedFeatureId, {
        includedApiIds: preview.layer1.apis.filter(a => a.included).map(a => a.id),
        includedTableIds: preview.layer2.tables.filter(t => t.included).map(t => t.id),
        includedServiceIds: preview.layer2.services.filter(s => s.included).map(s => s.id),
      })
      downloadBlob(resp.data as Blob, `${preview.feature.name}-skill.md`)
    } catch {
      message.error('生成失败')
    }
  }

  const handleDownloadIndex = async () => {
    try {
      const resp = await skillApi.downloadIndex()
      downloadBlob(resp.data as Blob, 'business-index.md')
    } catch {
      message.error('下载失败')
    }
  }

  return (
    <Layout style={{ height: '100%', background: '#fff' }}>
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid #f0f0f0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <span style={{ fontWeight: 600, fontSize: 16 }}>Skill 导出</span>
        <Space>
          <Tooltip title="下载 business-index.md">
            <Button icon={<DownloadOutlined />} onClick={handleDownloadIndex}>
              Business Index
            </Button>
          </Tooltip>
          <Tooltip title="下载 CLAUDE.md 模板">
            <Button
              onClick={async () => {
                try {
                  const resp = await skillApi.downloadClaudeMd()
                  downloadBlob(resp.data as Blob, 'CLAUDE.md')
                } catch {
                  message.error('下载失败')
                }
              }}
            >
              CLAUDE.md 模板
            </Button>
          </Tooltip>
        </Space>
      </div>
      <Layout style={{ flex: 1, overflow: 'hidden' }}>
        <Sider
          width={420}
          style={{
            background: 'var(--dam-shell-surface)',
            borderRight: '1px solid var(--dam-shell-border)',
            height: '100%',
            overflow: 'auto',
          }}
        >
          <MatchInputPanel onMatch={handleMatch} loading={loading} />
          {matchResult && (
            <>
              <Divider />
              <MatchResultPanel
                result={matchResult}
                selectedFeatureId={selectedFeatureId}
                onSelectFeature={loadPreview}
              />
            </>
          )}
        </Sider>
        <Content style={{ padding: 16, overflow: 'auto' }}>
          <SkillPreviewPanel
            preview={preview}
            loading={previewLoading}
            onPreviewChange={setPreview}
            onGenerate={handleGenerate}
          />
        </Content>
      </Layout>
    </Layout>
  )
}

export default SkillExportPage
