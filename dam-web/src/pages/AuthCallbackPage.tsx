import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Spin, message } from 'antd'
import { callback } from '../api/auth'
import { useAuthStore } from '../stores/authStore'

export default function AuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const login = useAuthStore(s => s.login)

  useEffect(() => {
    const code = searchParams.get('code')
    if (!code) {
      message.error('缺少授权码')
      navigate('/login', { replace: true })
      return
    }

    callback(code)
      .then(({ token, user }) => {
        login(token, user)
        message.success(`欢迎，${user.name}`)
        navigate('/', { replace: true })
      })
      .catch(() => {
        message.error('登录失败，请重试')
        navigate('/login', { replace: true })
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
      }}
    >
      <Spin size="large" tip="登录中..." />
    </div>
  )
}
