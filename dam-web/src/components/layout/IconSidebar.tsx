import { Tooltip, Avatar, Popconfirm } from 'antd'
import {
  AppstoreOutlined,
  BarChartOutlined,
  CodeOutlined,
  ShareAltOutlined,
  BulbOutlined,
  SettingOutlined,
  LogoutOutlined,
} from '@ant-design/icons'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../../stores/authStore'
import { useUiStore } from '../../stores/uiStore'
import type { ActiveView } from '../../stores/uiStore'

interface NavItem {
  key: string
  icon: React.ReactNode
  label: string
  path: string
}

const navItems: NavItem[] = [
  { key: 'dashboard', icon: <BarChartOutlined />, label: '资产大屏', path: '/dashboard' },
  { key: 'product',   icon: <AppstoreOutlined />, label: '产品视角', path: '/product' },
  { key: 'dev',       icon: <CodeOutlined />,     label: '研发视角', path: '/dev' },
  { key: 'graph',     icon: <ShareAltOutlined />, label: '全局图谱', path: '/graph' },
  { key: 'skill',     icon: <BulbOutlined />,     label: 'Skill 中心', path: '/skill' },
]

const btnStyle = (active: boolean): React.CSSProperties => ({
  width: 40,
  height: 40,
  border: 'none',
  borderRadius: 'var(--dam-radius-md)',
  background: active ? 'var(--dam-accent-glow)' : 'transparent',
  color: active ? 'var(--dam-accent)' : 'var(--dam-shell-text-dim)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 18,
  transition: 'var(--dam-transition-fast)',
  position: 'relative',
  boxShadow: active ? 'inset 2px 0 0 var(--dam-accent)' : 'none',
})

export default function IconSidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const setActiveView = useUiStore(s => s.setActiveView)

  const handleNav = (item: NavItem) => {
    if (['product', 'dev', 'graph', 'skill'].includes(item.key)) {
      setActiveView(item.key as ActiveView)
    }
    navigate(item.path)
  }

  const isActive = (path: string) => location.pathname.startsWith(path)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        height: '100%',
        padding: '8px 0',
        gap: 4,
      }}
    >
      {navItems.map(item => (
        <Tooltip key={item.key} title={item.label} placement="right">
          <button
            onClick={() => handleNav(item)}
            style={btnStyle(isActive(item.path))}
            onMouseEnter={e => {
              if (!isActive(item.path)) {
                (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.05)'
                ;(e.currentTarget as HTMLElement).style.color = '#CBD5E1'
              }
            }}
            onMouseLeave={e => {
              if (!isActive(item.path)) {
                (e.currentTarget as HTMLElement).style.background = 'transparent'
                ;(e.currentTarget as HTMLElement).style.color = 'var(--dam-shell-text-dim)'
              }
            }}
          >
            {item.icon}
          </button>
        </Tooltip>
      ))}

      <div style={{ flex: 1 }} />

      <Tooltip title="管理后台" placement="right">
        <button
          onClick={() => navigate('/admin')}
          style={btnStyle(isActive('/admin'))}
        >
          <SettingOutlined />
        </button>
      </Tooltip>

      <Popconfirm title="确认退出登录？" onConfirm={logout} placement="right">
        <Tooltip title={user?.name ?? '退出'} placement="right">
          <div style={{ cursor: 'pointer', marginBottom: 4 }}>
            {user?.avatarUrl ? (
              <Avatar size={28} src={user.avatarUrl} />
            ) : (
              <Avatar size={28} icon={<LogoutOutlined />} style={{ background: 'var(--dam-shell-surface)' }} />
            )}
          </div>
        </Tooltip>
      </Popconfirm>
    </div>
  )
}
