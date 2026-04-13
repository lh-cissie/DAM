import React, { useState } from 'react'
import { List, Tag, Progress, Typography, Button, AutoComplete, Space } from 'antd'
import { EyeOutlined } from '@ant-design/icons'
import { MatchResponse, MatchedNode } from '../../api/skill'
import http from '../../api/http'

const { Text } = Typography

const ENTITY_COLORS: Record<string, string> = {
  FEATURE: 'green',
  SERVICE: 'pink',
  API: 'red',
  DB_TABLE: 'blue',
  PRODUCT_LINE: 'blue',
  APPLICATION: 'cyan',
  DOMAIN: 'purple',
  REQUIREMENT: 'orange',
  PAGE: 'gold',
  TECH_DOC: 'default',
  CODE_PATH: 'default',
}

interface SearchOption {
  value: string
  label: React.ReactNode
  node: MatchedNode
}

interface Props {
  result: MatchResponse
  selectedFeatureId: number | null
  onSelectFeature: (id: number) => void
}

const MatchResultPanel: React.FC<Props> = ({ result, selectedFeatureId, onSelectFeature }) => {
  const [extraNodes, setExtraNodes] = useState<MatchedNode[]>([])
  const [searchOptions, setSearchOptions] = useState<SearchOption[]>([])

  const handleSearch = async (q: string) => {
    if (!q) return
    try {
      const res = await http.get<{ data: { results: Array<{ entityType: string; id: number; name: string }> } }>(
        `/api/v1/search?q=${encodeURIComponent(q)}`
      )
      const opts: SearchOption[] = (res.data.data?.results || []).map(item => ({
        value: `${item.entityType}:${item.id}`,
        label: (
          <span>
            <Tag color={ENTITY_COLORS[item.entityType] || 'default'}>{item.entityType}</Tag>
            {item.name}
          </span>
        ),
        node: {
          entity_type: item.entityType,
          entity_id: item.id,
          entity_name: item.name,
          confidence: 1,
          reason: '手动添加',
        },
      }))
      setSearchOptions(opts)
    } catch {
      // 搜索失败时静默忽略
    }
  }

  const allNodes = [...result.matched_nodes, ...extraNodes]

  return (
    <div>
      <Text strong>匹配结果（{allNodes.length} 个节点）</Text>
      <List
        size="small"
        dataSource={allNodes}
        style={{ marginTop: 8 }}
        renderItem={(node) => (
          <List.Item
            actions={
              node.entity_type === 'FEATURE'
                ? [
                    <Button
                      key="preview"
                      type="link"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => onSelectFeature(node.entity_id)}
                      style={selectedFeatureId === node.entity_id ? { fontWeight: 700 } : {}}
                    >
                      预览
                    </Button>,
                  ]
                : []
            }
          >
            <List.Item.Meta
              title={
                <Space>
                  <Tag color={ENTITY_COLORS[node.entity_type] || 'default'}>{node.entity_type}</Tag>
                  {node.entity_name}
                </Space>
              }
              description={
                <>
                  <Progress
                    percent={Math.round(node.confidence * 100)}
                    size="small"
                    style={{ marginBottom: 2 }}
                  />
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {node.reason}
                  </Text>
                </>
              }
            />
          </List.Item>
        )}
      />
      <AutoComplete
        style={{ width: '100%', marginTop: 8 }}
        placeholder="手动追加节点..."
        options={searchOptions}
        onSearch={handleSearch}
        onSelect={(_: string, opt: SearchOption) =>
          setExtraNodes(prev => [...prev, opt.node])
        }
      />
    </div>
  )
}

export default MatchResultPanel
