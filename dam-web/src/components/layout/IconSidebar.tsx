import { Tooltip, Avatar, Popconfirm } from 'antd'
import {
  AppstoreOutlined,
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
  key: ActiveView
  icon: React.ReactNode
  label: string
  path: string
}

const navItems: NavItem[] = [
  { key: 'product', icon: <AppstoreOutlined />, label: '产品视角', path: '/product' },
  { key: 'dev', icon: <CodeOutlined />, label: '研发视角', path: '/dev' },
  { key: 'graph', icon: <ShareAltOutlined />, label: '全局图谱', path: '/graph' },
  { key: 'skill', icon: <BulbOutlined />, label: 'Skill 中心', path: '/skill' },
]

export default function IconSidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const setActiveView = useUiStore(s => s.setActiveView)

  const handleNav = (item: NavItem) => {
    setActiveView(item.key)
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
            style={{
              width: 40,
              height: 40,
              border: 'none',
              borderRadius: 8,
              background: isActive(item.path) ? '#e6f4ff' : 'transparent',
              color: isActive(item.path) ? '#1677ff' : '#8c8c8c',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              transition: 'all 0.15s',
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
          style={{
            width: 40,
            height: 40,
            border: 'none',
            borderRadius: 8,
            background: isActive('/admin') ? '#e6f4ff' : 'transparent',
            color: isActive('/admin') ? '#1677ff' : '#8c8c8c',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 18,
          }}
        >
          <SettingOutlined />
        </button>
      </Tooltip>

      <Popconfirm title="确认退出登录？" onConfirm={logout} placement="right">
        <Tooltip title={user?.name ?? '退出'} placement="right">
          <div style={{ cursor: 'pointer', marginBottom: 4 }}>
            {user?.avatarUrl ? (
              <Avatar size={32} src={user.avatarUrl} />
            ) : (
              <Avatar size={32} icon={<LogoutOutlined />} />
            )}
          </div>
        </Tooltip>
      </Popconfirm>
    </div>
  )
}
