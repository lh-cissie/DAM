import { Outlet } from 'react-router-dom'
import IconSidebar from './IconSidebar'
import GlobalSearchBar from './GlobalSearchBar'

export default function AppLayout() {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '48px 1fr',
        gridTemplateRows: '48px 1fr',
        height: '100vh',
        overflow: 'hidden',
      }}
    >
      {/* Top search bar - spans all columns */}
      <div
        style={{
          gridColumn: '1 / -1',
          gridRow: '1',
          borderBottom: '1px solid #f0f0f0',
          background: '#fff',
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          gap: 12,
          zIndex: 10,
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 15, color: '#1677ff', whiteSpace: 'nowrap' }}>
          DAM
        </span>
        <GlobalSearchBar />
      </div>

      {/* Left icon sidebar */}
      <div
        style={{
          gridColumn: '1',
          gridRow: '2',
          borderRight: '1px solid #f0f0f0',
          background: '#fafafa',
          overflow: 'hidden',
        }}
      >
        <IconSidebar />
      </div>

      {/* Main content area */}
      <div
        style={{
          gridColumn: '2',
          gridRow: '2',
          overflow: 'hidden',
          background: '#fff',
          height: '100%',
        }}
      >
        <Outlet />
      </div>
    </div>
  )
}
