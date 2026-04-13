import { Button, Card, Space, Typography } from 'antd'
import { WechatOutlined } from '@ant-design/icons'
import { message } from 'antd'
import { getLoginUrl, devLogin } from '../api/auth'
import { useAuthStore } from '../stores/authStore'
import { useNavigate } from 'react-router-dom'

const { Title, Text } = Typography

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
        background: '#f0f2f5',
      }}
    >
      <Card style={{ width: 380, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
        <Space direction="vertical" size="large" style={{ width: '100%', textAlign: 'center' }}>
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              Digital Asset Manager
            </Title>
            <Text type="secondary">数字资产管理系统</Text>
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
          <Button size="large" onClick={handleDevLogin} style={{ width: '100%' }}>
            Dev Login（仅开发环境）
          </Button>
        </Space>
      </Card>
    </div>
  )
}
