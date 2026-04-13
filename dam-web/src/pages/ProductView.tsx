import { Outlet } from 'react-router-dom'
import AssetTree from '../components/tree/AssetTree'

export default function ProductView() {
  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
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
  )
}
