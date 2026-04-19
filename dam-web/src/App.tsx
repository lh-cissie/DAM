import { Navigate, Route, Routes } from 'react-router-dom'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import LoginPage from './pages/LoginPage'
import AuthCallbackPage from './pages/AuthCallbackPage'
import AppLayout from './components/layout/AppLayout'
import ProductView from './pages/ProductView'
import DevView from './pages/DevView'
import AssetDetailPage from './pages/AssetDetailPage'
import AdminPage from './pages/AdminPage'
import GlobalGraphView from './pages/GlobalGraphView'
import SkillExportPage from './pages/SkillExport'
import DashboardPage from './pages/Dashboard'
import PrivateRoute from './components/auth/PrivateRoute'
import AdminRoute from './components/auth/AdminRoute'
import { ErrorBoundary } from './components/ErrorBoundary'

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div style={{ padding: 48, textAlign: 'center', color: '#8c8c8c', fontSize: 18 }}>
      {title}
    </div>
  )
}

export default function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route
          path="/"
          element={
            <PrivateRoute>
              <AppLayout />
            </PrivateRoute>
          }
        >
          <Route index element={<Navigate to="/product" replace />} />
          <Route path="product/*" element={<ProductView />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="dev/*" element={<DevView />} />
          <Route
            path="graph"
            element={<GlobalGraphView />}
          />
          <Route
            path="skill"
            element={<SkillExportPage />}
          />
          <Route path="assets/:entityType/:id" element={
            <ErrorBoundary>
              <AssetDetailPage />
            </ErrorBoundary>
          } />
          <Route
            path="admin"
            element={
              <AdminRoute>
                <AdminPage />
              </AdminRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ConfigProvider>
  )
}
