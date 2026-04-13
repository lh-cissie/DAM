import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Result } from 'antd'
import { useAuthStore } from '../../stores/authStore'

interface Props {
  children: ReactNode
}

export default function AdminRoute({ children }: Props) {
  const user = useAuthStore(s => s.user)
  if (!user) {
    return <Navigate to="/login" replace />
  }
  if (user.systemRole !== 'SYSTEM_ADMIN') {
    return (
      <Result
        status="403"
        title="403"
        subTitle="你没有权限访问此页面"
      />
    )
  }
  return <>{children}</>
}
