import { Outlet, useLocation } from 'react-router-dom'
import { Avatar, Popconfirm, Tooltip } from 'antd'
import { BellOutlined, LogoutOutlined } from '@ant-design/icons'
import IconSidebar from './IconSidebar'
import GlobalSearchBar from './GlobalSearchBar'
import { useAuthStore } from '../../stores/authStore'

const PAGE_NAMES: Record<string, string> = {
  '/dashboard': '资产大屏',
  '/product': '产品视角',
  '/dev': '研发视角',
  '/graph': '全局图谱',
  '/skill': 'Skill 中心',
  '/admin': '管理后台',
}

function getPageName(pathname: string): string {
  for (const [prefix, name] of Object.entries(PAGE_NAMES)) {
    if (pathname.startsWith(prefix)) return name
  }
  return 'DAM'
}

export default function AppLayout() {
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const pageName = getPageName(location.pathname)

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '48px 1fr',
        gridTemplateRows: '56px 1fr',
        height: '100vh',
        overflow: 'hidden',
      }}
    >
      {/* TopBar */}
      <div
        style={{
          gridColumn: '1 / -1',
          gridRow: '1',
          borderBottom: '1px solid var(--dam-shell-border)',
          background: 'var(--dam-shell-bg)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          gap: 16,
          zIndex: 10,
        }}
      >
        {/* Logo */}
        <span style={{ fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap', letterSpacing: '0.5px' }}>
          <span style={{ color: 'var(--dam-accent)' }}>◆</span>
          <span style={{ color: 'var(--dam-shell-text)', marginLeft: 6 }}>DAM</span>
        </span>

        {/* Breadcrumb */}
        <span style={{ color: 'var(--dam-shell-text-muted)', fontSize: 'var(--dam-font-base)' }}>
          {pageName}
        </span>

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Search */}
        <GlobalSearchBar />

        {/* Bell */}
        <Tooltip title="通知（暂未开放）" placement="bottom">
          <BellOutlined
            style={{
              fontSize: 18,
              color: 'var(--dam-shell-text-muted)',
              cursor: 'default',
              opacity: 0.6,
            }}
          />
        </Tooltip>

        {/* Avatar */}
        <Popconfirm title="确认退出登录？" onConfirm={logout} placement="bottomRight">
          <Tooltip title={user?.name ?? '退出'} placement="bottom">
            <div style={{ cursor: 'pointer' }}>
              {user?.avatarUrl ? (
                <Avatar size={28} src={user.avatarUrl} />
              ) : (
                <Avatar size={28} icon={<LogoutOutlined />} style={{ background: 'var(--dam-shell-surface)' }} />
              )}
            </div>
          </Tooltip>
        </Popconfirm>
      </div>

      {/* Left Sidebar */}
      <div
        style={{
          gridColumn: '1',
          gridRow: '2',
          borderRight: '1px solid var(--dam-shell-border)',
          background: 'var(--dam-shell-bg)',
          overflow: 'hidden',
        }}
      >
        <IconSidebar />
      </div>

      {/* Main content */}
      <div
        style={{
          gridColumn: '2',
          gridRow: '2',
          overflow: 'hidden',
          background: 'var(--dam-content-bg)',
          height: '100%',
        }}
      >
        <Outlet />
      </div>
    </div>
  )
}
