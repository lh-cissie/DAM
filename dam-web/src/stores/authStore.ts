import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '../types'

interface AuthState {
  token: string | null
  user: User | null
  isLoggedIn: boolean
  login: (token: string, user: User) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isLoggedIn: false,
      login: (token, user) => {
        localStorage.setItem('dam_token', token)
        set({ token, user, isLoggedIn: true })
      },
      logout: () => {
        localStorage.removeItem('dam_token')
        set({ token: null, user: null, isLoggedIn: false })
      },
    }),
    { name: 'dam-auth' }
  )
)
