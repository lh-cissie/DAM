import http from './http'
import type { User } from '../types'

export const getLoginUrl = () =>
  http.get<{ url: string }>('/auth/login-url').then(r => r.data)

export const callback = (code: string) =>
  http.post<{ token: string; user: User }>('/auth/callback', { code }).then(r => r.data)

export const getMe = () =>
  http.get<User>('/api/v1/users/me').then(r => r.data)

export const devLogin = () =>
  http.post<{ token: string; user: User }>('/auth/dev-login').then(r => r.data)
