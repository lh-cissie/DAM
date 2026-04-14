import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Button, Space } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import AssetTree from '../components/tree/AssetTree'
import FeatureCreateModal from '../components/feature/FeatureCreateModal'

export default function ProductView() {
  const [featureCreateModalOpen, setFeatureCreateModalOpen] = useState(false)
  const navigate = useNavigate()

  const handleCreateFeature = (featureId: number) => {
    setFeatureCreateModalOpen(false)
    navigate(`/assets/feature/${featureId}`)
  }

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden', flexDirection: 'column' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #f0f0f0', display: 'flex', justifyContent: 'flex-end' }}>
        <Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setFeatureCreateModalOpen(true)}
          >
            新建功能
          </Button>
        </Space>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <div
          style={{
            width: 220,
            borderRight: '1px solid #f0f0f0',
            overflow: 'auto',
            flexShrink: 0,
          }}
        >
          <AssetTree viewType="product" />
        </div>
        <div style={{ flex: 1, overflow: 'auto' }}>
          <Outlet />
        </div>
      </div>

      <FeatureCreateModal
        open={featureCreateModalOpen}
        onClose={() => setFeatureCreateModalOpen(false)}
        onCreated={handleCreateFeature}
      />
    </div>
  )
}
