import React from 'react'
import { Collapse, Checkbox, Button, Space, Typography, Spin, Empty, Tag, Divider } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import { SkillPreview } from '../../api/skill'

const { Text } = Typography

interface Props {
  preview: SkillPreview | null
  loading: boolean
  onPreviewChange: (p: SkillPreview) => void
  onGenerate: () => void
}

type LayerKey = keyof SkillPreview

interface ListItem {
  id: number
  title?: string
  name?: string
  path?: string
  included: boolean
}

const SkillPreviewPanel: React.FC<Props> = ({ preview, loading, onPreviewChange, onGenerate }) => {
  if (loading) return <Spin style={{ display: 'block', marginTop: 80 }} />
  if (!preview) {
    return (
      <Empty
        description="请先在左侧输入需求描述，AI 匹配后选择 Feature 查看预览"
        style={{ marginTop: 80 }}
      />
    )
  }

  const toggleItem = (layer: LayerKey, key: string, id: number) => {
    const updated = { ...preview }
    const layerData = updated[layer] as Record<string, ListItem[]>
    layerData[key] = layerData[key].map(item =>
      item.id === id ? { ...item, included: !item.included } : item
    )
    onPreviewChange(updated)
  }

  const renderList = (items: ListItem[], layer: LayerKey, key: string) =>
    items.map(item => (
      <div key={item.id} style={{ padding: '4px 0' }}>
        <Checkbox
          checked={item.included}
          onChange={() => toggleItem(layer, key, item.id)}
        >
          {item.title || item.name || item.path}
        </Checkbox>
      </div>
    ))

  const collapseItems = [
    {
      key: '1',
      label: `第1层：业务背景 (${preview.layer1.requirements.length} PRD + ${preview.layer1.apis.length} 接口 + ${preview.layer1.pages.length} 页面)`,
      children: (
        <>
          <Text type="secondary">PRD / 需求文档</Text>
          {renderList(preview.layer1.requirements, 'layer1', 'requirements')}
          <Divider style={{ margin: '8px 0' }} />
          <Text type="secondary">调用接口</Text>
          {renderList(
            preview.layer1.apis.map(a => ({ ...a, name: a.path })),
            'layer1',
            'apis'
          )}
          {preview.layer1.pages.length > 0 && (
            <>
              <Divider style={{ margin: '8px 0' }} />
              <Text type="secondary">相关页面</Text>
              {renderList(preview.layer1.pages, 'layer1', 'pages')}
            </>
          )}
        </>
      ),
    },
    {
      key: '2',
      label: `第2层：技术细节 (${preview.layer2.tables.length} 数据表 + ${preview.layer2.services.length} 服务)`,
      children: (
        <>
          <Text type="secondary">数据表</Text>
          {renderList(preview.layer2.tables, 'layer2', 'tables')}
          <Divider style={{ margin: '8px 0' }} />
          <Text type="secondary">所属服务</Text>
          {renderList(preview.layer2.services, 'layer2', 'services')}
          {preview.layer2.techDocs.length > 0 && (
            <>
              <Divider style={{ margin: '8px 0' }} />
              <Text type="secondary">技术文档</Text>
              {renderList(preview.layer2.techDocs, 'layer2', 'techDocs')}
            </>
          )}
          {preview.layer2.codePaths.length > 0 && (
            <>
              <Divider style={{ margin: '8px 0' }} />
              <Text type="secondary">代码路径</Text>
              {renderList(
                preview.layer2.codePaths.map(c => ({ ...c, name: c.path })),
                'layer2',
                'codePaths'
              )}
            </>
          )}
        </>
      ),
    },
    {
      key: '3',
      label: (
        <>
          <Tag color="orange">!</Tag>
          {`第3层：跨功能依赖 (${preview.layer3.dependencies.length} 个)`}
        </>
      ),
      children:
        preview.layer3.dependencies.length === 0 ? (
          <Text type="secondary">无跨功能依赖</Text>
        ) : (
          renderList(preview.layer3.dependencies, 'layer3', 'dependencies')
        ),
    },
  ]

  return (
    <div>
      <div
        style={{
          marginBottom: 12,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text strong style={{ fontSize: 15 }}>
          {preview.feature.name}
        </Text>
        <Space>
          <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={onGenerate}
              style={{
                background: 'linear-gradient(135deg, #3B82F6, #2563EB)',
                border: 'none',
                color: '#fff',
              }}
            >
            生成 Skill 文件
          </Button>
        </Space>
      </div>
      <Collapse defaultActiveKey={['1', '2', '3']} items={collapseItems} />
    </div>
  )
}

export default SkillPreviewPanel
