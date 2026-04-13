import React from 'react'
import { Button, Segmented, Space, Tooltip } from 'antd'
import {
  FilterOutlined,
  FullscreenOutlined,
  ApartmentOutlined,
  NodeIndexOutlined,
} from '@ant-design/icons'

interface Props {
  layoutType: 'dagre' | 'force'
  onLayoutChange: (type: 'dagre' | 'force') => void
  onFilter: () => void
  onFitView: () => void
}

const GraphToolbar: React.FC<Props> = ({ layoutType, onLayoutChange, onFilter, onFitView }) => (
  <div
    style={{
      padding: '8px 16px',
      background: 'rgba(15,23,42,0.85)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      borderBottom: '1px solid #334155',
      display: 'flex',
      gap: 8,
      alignItems: 'center',
    }}
  >
    <Segmented
      value={layoutType}
      onChange={(v) => onLayoutChange(v as 'dagre' | 'force')}
      options={[
        { label: '层级布局', value: 'dagre', icon: <ApartmentOutlined /> },
        { label: '力导向', value: 'force', icon: <NodeIndexOutlined /> },
      ]}
      style={{ background: 'rgba(255,255,255,0.08)', color: '#F1F5F9' }}
    />
    <Space>
      <Tooltip title="过滤">
        <Button icon={<FilterOutlined />} onClick={onFilter}>
          过滤
        </Button>
      </Tooltip>
      <Tooltip title="适合视口">
        <Button icon={<FullscreenOutlined />} onClick={onFitView} />
      </Tooltip>
    </Space>
  </div>
)

export default GraphToolbar
