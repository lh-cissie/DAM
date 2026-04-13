import { Button } from 'antd'
import { WechatOutlined } from '@ant-design/icons'
import { message } from 'antd'
import { getLoginUrl, devLogin } from '../api/auth'
import { useAuthStore } from '../stores/authStore'
import { useNavigate } from 'react-router-dom'

export default function LoginPage() {
  const login = useAuthStore(s => s.login)
  const navigate = useNavigate()

  const handleLogin = async () => {
    try {
      const { url } = await getLoginUrl()
      window.location.href = url
    } catch {
      message.error('获取登录地址失败，请稍后重试')
    }
  }

  const handleDevLogin = async () => {
    try {
      const data = await devLogin()
      login(data.token, data.user)
      navigate('/')
    } catch {
      message.error('Dev login 失败')
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'var(--dam-shell-bg)',
        backgroundImage: `
          radial-gradient(ellipse at 20% 50%, rgba(59,130,246,0.08) 0%, transparent 60%),
          radial-gradient(ellipse at 80% 20%, rgba(99,102,241,0.06) 0%, transparent 50%)
        `,
      }}
    >
      <div
        style={{
          width: 380,
          padding: '40px 32px',
          background: 'rgba(30,41,59,0.85)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid var(--dam-shell-border)',
          borderRadius: 'var(--dam-radius-lg)',
          boxShadow: 'var(--dam-shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          alignItems: 'center',
          textAlign: 'center',
        }}
      >
        <div>
          <div style={{ fontSize: 32, fontWeight: 700, marginBottom: 8 }}>
            <span style={{ color: 'var(--dam-accent)', textShadow: '0 0 20px rgba(59,130,246,0.5)' }}>◆</span>
            <span style={{ color: 'var(--dam-shell-text)', marginLeft: 8 }}>DAM</span>
          </div>
          <div style={{ color: 'var(--dam-shell-text-muted)', fontSize: 'var(--dam-font-base)' }}>
            数字资产管理系统
          </div>
        </div>

        <Button
          type="primary"
          size="large"
          icon={<WechatOutlined />}
          onClick={handleLogin}
          style={{ width: '100%', background: '#00b96b', borderColor: '#00b96b' }}
        >
          使用飞书登录
        </Button>

        <Button
          size="large"
          onClick={handleDevLogin}
          style={{
            width: '100%',
            background: 'var(--dam-accent)',
            borderColor: 'var(--dam-accent)',
            color: '#fff',
          }}
        >
          Dev Login（仅开发环境）
        </Button>
      </div>
    </div>
  )
}
