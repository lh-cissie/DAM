import React, { useState } from 'react'
import { Button, Space } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import MatchPanel from './MatchPanel'
import PreviewPanel from './PreviewPanel'
import { skillApi, downloadBlob } from '../../api/skill'

const SkillExportPage: React.FC = () => {
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<number[]>([])

  const handleDownloadIndex = async () => {
    try {
      const resp = await skillApi.downloadIndex()
      downloadBlob(resp.data as Blob, 'business-index.md')
    } catch { /* ignore */ }
  }

  const handleDownloadClaude = async () => {
    try {
      const resp = await skillApi.downloadClaudeMd()
      downloadBlob(resp.data as Blob, 'CLAUDE.md')
    } catch { /* ignore */ }
  }

  return (
    <div style={{ background: '#F5F7FA', minHeight: '100%', padding: '24px', display: 'flex', flexDirection: 'column' }}>
      {/* 顶部标题栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#111827' }}>Skill 中心</h2>
          <p style={{ color: '#6b7280', fontSize: 13, marginTop: 4, marginBottom: 0 }}>
            描述你要实现的需求，AI 匹配对应功能，导出完整技术上下文供 AI Coding Agent 使用
          </p>
        </div>
        <Space>
          <Button icon={<DownloadOutlined />} onClick={handleDownloadIndex}>Business Index</Button>
          <Button onClick={handleDownloadClaude}>CLAUDE.md 模板</Button>
        </Space>
      </div>

      {/* 两栏主体 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '2fr 3fr',
        gap: 20,
        flex: 1,
        minHeight: 0,
      }}>
        <MatchPanel onSelectionChange={setSelectedFeatureIds} />
        <PreviewPanel featureIds={selectedFeatureIds} />
      </div>
    </div>
  )
}

export default SkillExportPage
