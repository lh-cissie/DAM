import React from 'react'
import { Badge, Button, Descriptions, Divider, Space, Tag, Typography } from 'antd'
import { CloseOutlined, LinkOutlined, ApartmentOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'

const { Text, Title } = Typography

const ENTITY_TYPE_COLORS: Record<string, string> = {
  PRODUCT_LINE: '#1677FF',
  APPLICATION: '#13C2C2',
  FEATURE: '#52C41A',
  PAGE: '#FAAD14',
  REQUIREMENT: '#FA8C16',
  DOMAIN: '#722ED1',
  SERVICE: '#EB2F96',
  API: '#FF4D4F',
  DB_TABLE: '#597EF7',
  TECH_DOC: '#8C8C8C',
  CODE_PATH: '#8C8C8C',
}

const ENTITY_TYPE_LABELS: Record<string, string> = {
  PRODUCT_LINE: '产品线',
  APPLICATION: '应用',
  FEATURE: '特性',
  PAGE: '页面',
  REQUIREMENT: '需求',
  DOMAIN: '业务域',
  SERVICE: '服务',
  API: 'API',
  DB_TABLE: '数据表',
  TECH_DOC: '技术文档',
  CODE_PATH: '代码路径',
}

interface NodePreviewPanelProps {
  node: {
    id: string
    entityType: string
    name: string
    pgId: number
    summary?: string
  }
  onClose: () => void
  onHighlightUpstream?: (entityType: string, pgId: number) => void
  onHighlightDownstream?: (entityType: string, pgId: number) => void
  onClearHighlight?: () => void
}

const NodePreviewPanel: React.FC<NodePreviewPanelProps> = ({
  node,
  onClose,
  onHighlightUpstream,
  onHighlightDownstream,
  onClearHighlight,
}) => {
  const navigate = useNavigate()
  const color = ENTITY_TYPE_COLORS[node.entityType] || '#8C8C8C'
  const label = ENTITY_TYPE_LABELS[node.entityType] || node.entityType

  return (
    <div
      style={{
        position: 'absolute',
        right: 0,
        top: 0,
        bottom: 0,
        width: 320,
        background: '#fff',
        boxShadow: '-2px 0 8px rgba(0,0,0,0.1)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 100,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid #f0f0f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: color,
        }}
      >
        <Space>
          <Tag color="white" style={{ color, fontWeight: 600, border: 'none' }}>
            {label}
          </Tag>
          <Text strong style={{ color: '#fff', fontSize: 14 }}>
            {node.name}
          </Text>
        </Space>
        <Button
          type="text"
          icon={<CloseOutlined />}
          onClick={onClose}
          style={{ color: '#fff' }}
          size="small"
        />
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
        <Descriptions column={1} size="small" labelStyle={{ color: '#8c8c8c', width: 80 }}>
          <Descriptions.Item label="ID">{node.pgId}</Descriptions.Item>
          <Descriptions.Item label="节点Key">{node.id}</Descriptions.Item>
          <Descriptions.Item label="类型">{label}</Descriptions.Item>
        </Descriptions>

        {node.summary && (
          <>
            <Divider style={{ margin: '12px 0' }} />
            <div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                摘要
              </Text>
              <div
                style={{
                  marginTop: 4,
                  padding: 8,
                  background: '#f5f5f5',
                  borderRadius: 4,
                  fontSize: 13,
                  lineHeight: 1.6,
                }}
              >
                {node.summary}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer Actions */}
      <div
        style={{
          padding: '12px 16px',
          borderTop: '1px solid #f0f0f0',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <Button
          type="primary"
          icon={<LinkOutlined />}
          block
          onClick={() =>
            navigate(`/assets/${node.entityType.toLowerCase()}/${node.pgId}`)
          }
        >
          查看详情
        </Button>
        <Space style={{ width: '100%' }}>
          <Button
            icon={<ApartmentOutlined />}
            size="small"
            style={{ flex: 1 }}
            onClick={() => onHighlightUpstream?.(node.entityType, node.pgId)}
          >
            高亮上游
          </Button>
          <Button
            icon={<ApartmentOutlined />}
            size="small"
            style={{ flex: 1 }}
            onClick={() => onHighlightDownstream?.(node.entityType, node.pgId)}
          >
            高亮下游
          </Button>
          <Button size="small" onClick={() => onClearHighlight?.()}>
            清除
          </Button>
        </Space>
      </div>
    </div>
  )
}

export default NodePreviewPanel
