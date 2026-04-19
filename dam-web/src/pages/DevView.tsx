import { Outlet } from 'react-router-dom'
import AssetTree from '../components/tree/AssetTree'

export default function DevView() {
  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      <AssetTree viewType="dev">
        <Outlet />
      </AssetTree>
    </div>
  )
}
