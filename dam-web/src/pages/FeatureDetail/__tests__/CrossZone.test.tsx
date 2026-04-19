import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as assetsApi from '../../../api/assets'
import CrossZone from '../CrossZone'
import type { AssetRelation } from '../../../types'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listRelations: vi.fn(),
    createRelation: vi.fn(),
    deleteRelation: vi.fn(),
    getService: vi.fn(),
    getDomain: vi.fn(),
    getApi: vi.fn(),
    getDbTable: vi.fn(),
    getFeature: vi.fn(),
    search: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

const makeRelation = (overrides: Partial<AssetRelation>): AssetRelation => ({
  id: 1, sourceType: 'FEATURE', sourceId: 10,
  relationType: 'CALLS', targetType: 'SERVICE', targetId: 20,
  ...overrides,
})

beforeEach(() => {
  vi.mocked(assetsApi.listRelations).mockResolvedValue([])
  vi.mocked(assetsApi.getService).mockResolvedValue({ id: 20, name: 'outsource-svc', description: '', domainId: 5 } as any)
  vi.mocked(assetsApi.getDomain).mockResolvedValue({ id: 5, name: '订单域', description: '' } as any)
  vi.mocked(assetsApi.getApi).mockResolvedValue({ id: 30, httpMethod: 'POST', path: '/order/start', name: '', serviceId: 20 } as any)
  vi.mocked(assetsApi.getDbTable).mockResolvedValue({ id: 40, name: 'order_table', serviceId: 20 } as any)
  vi.mocked(assetsApi.getFeature).mockResolvedValue({ id: 50, name: '接单偏好设置', description: '' } as any)
})

describe('CrossZone', () => {
  it('renders three group headings', async () => {
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => {
      expect(screen.getByText('关联服务')).toBeInTheDocument()
      expect(screen.getByText('关联接口')).toBeInTheDocument()
      expect(screen.getByText('关联数据表')).toBeInTheDocument()
    })
  })

  it('renders service relation node', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ sourceType, sourceId }: any) => {
      if (sourceType === 'FEATURE' && sourceId === 10) {
        return Promise.resolve([makeRelation({ id: 1, targetType: 'SERVICE', targetId: 20, relationType: 'CALLS' })])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('outsource-svc')).toBeInTheDocument())
    await waitFor(() => expect(screen.getByText(/订单域/)).toBeInTheDocument())
  })

  it('renders API relation node', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ sourceType, sourceId }: any) => {
      if (sourceType === 'FEATURE' && sourceId === 10) {
        return Promise.resolve([makeRelation({ id: 2, targetType: 'API', targetId: 30, relationType: 'DEFINES' })])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText(/POST.*\/order\/start/)).toBeInTheDocument())
  })

  it('renders upstream feature dependency', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ sourceType, sourceId }: any) => {
      if (sourceType === 'FEATURE' && sourceId === 10) {
        return Promise.resolve([
          makeRelation({ id: 3, targetType: 'FEATURE', targetId: 50, relationType: 'DEPENDS_ON' }),
        ])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('接单偏好设置')).toBeInTheDocument())
    expect(screen.getByText(/↑.*本功能依赖/)).toBeInTheDocument()
  })

  it('renders downstream deps readonly', async () => {
    vi.mocked(assetsApi.listRelations).mockImplementation(({ targetType, targetId }: any) => {
      if (targetType === 'FEATURE' && targetId === 10) {
        return Promise.resolve([
          makeRelation({ id: 4, sourceType: 'FEATURE', sourceId: 50, targetType: 'FEATURE', targetId: 10, relationType: 'DEPENDS_ON' }),
        ])
      }
      return Promise.resolve([])
    })
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => expect(screen.getByText(/↓.*被以下功能依赖/)).toBeInTheDocument())
    await waitFor(() => expect(screen.getByText('接单偏好设置')).toBeInTheDocument())
  })

  it('shows inline search on "+ 关联" click', async () => {
    const user = userEvent.setup()
    renderWithQC(<CrossZone featureId={10} />)
    await waitFor(() => screen.getByText('关联服务'))
    await user.click(screen.getAllByText('+ 关联')[0])
    expect(screen.getByPlaceholderText(/搜索/)).toBeInTheDocument()
  })
})
