import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as assetsApi from '../../../api/assets'
import DevAssetsZone from '../DevAssetsZone'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listApis: vi.fn(),
    listDbTables: vi.fn(),
    listTechDocsByService: vi.fn(),
    listRelations: vi.fn(),
    getDbTable: vi.fn(),
    getApi: vi.fn(),
    createApi: vi.fn(),
    createDbTable: vi.fn(),
    deleteTechDoc: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

const mockApi = { id: 1, httpMethod: 'POST', path: '/order/start', serviceId: 10 }
const mockTable = { id: 20, name: 'order_table', serviceId: 10 }

beforeEach(() => {
  vi.mocked(assetsApi.listApis).mockResolvedValue({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 50 })
  vi.mocked(assetsApi.listDbTables).mockResolvedValue({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 50 })
  vi.mocked(assetsApi.listTechDocsByService).mockResolvedValue([])
  vi.mocked(assetsApi.listRelations).mockResolvedValue([])
  vi.mocked(assetsApi.getDbTable).mockResolvedValue(mockTable as any)
  vi.mocked(assetsApi.getApi).mockResolvedValue(mockApi as any)
})

describe('DevAssetsZone', () => {
  it('renders section headings', async () => {
    renderWithQC(<DevAssetsZone serviceId={10} onSwaggerImport={vi.fn()} />)
    await waitFor(() => {
      expect(screen.getByText('接口')).toBeInTheDocument()
      expect(screen.getByText('数据表')).toBeInTheDocument()
      expect(screen.getByText('技术实现')).toBeInTheDocument()
    })
  })

  it('renders API entry with method and path', async () => {
    vi.mocked(assetsApi.listApis).mockResolvedValue({
      content: [mockApi as any], totalElements: 1, totalPages: 1, number: 0, size: 50,
    })
    renderWithQC(<DevAssetsZone serviceId={10} onSwaggerImport={vi.fn()} />)
    await waitFor(() => {
      expect(screen.getByText('POST')).toBeInTheDocument()
      expect(screen.getByText('/order/start')).toBeInTheDocument()
    })
  })

  it('renders API table context from WRITES relation', async () => {
    vi.mocked(assetsApi.listApis).mockResolvedValue({
      content: [mockApi as any], totalElements: 1, totalPages: 1, number: 0, size: 50,
    })
    vi.mocked(assetsApi.listRelations).mockImplementation(({ sourceType, sourceId }: any) => {
      if (sourceType === 'API' && sourceId === 1) {
        return Promise.resolve([{ id: 99, sourceType: 'API', sourceId: 1, relationType: 'WRITES', targetType: 'DB_TABLE', targetId: 20 }] as any)
      }
      return Promise.resolve([])
    })
    renderWithQC(<DevAssetsZone serviceId={10} onSwaggerImport={vi.fn()} />)
    await waitFor(() => expect(screen.getByText(/写.*order_table|order_table/)).toBeInTheDocument())
  })

  it('renders db table entry', async () => {
    vi.mocked(assetsApi.listDbTables).mockResolvedValue({
      content: [mockTable as any], totalElements: 1, totalPages: 1, number: 0, size: 50,
    })
    renderWithQC(<DevAssetsZone serviceId={10} onSwaggerImport={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('order_table')).toBeInTheDocument())
  })

  it('renders empty tech doc state', async () => {
    renderWithQC(<DevAssetsZone serviceId={10} onSwaggerImport={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('暂无技术实现')).toBeInTheDocument())
  })

  it('calls onSwaggerImport when import button clicked', async () => {
    const onSwaggerImport = vi.fn()
    const user = userEvent.setup()
    renderWithQC(<DevAssetsZone serviceId={10} onSwaggerImport={onSwaggerImport} />)
    await waitFor(() => screen.getByText('接口'))
    await user.click(screen.getByText('导入接口'))
    expect(onSwaggerImport).toHaveBeenCalled()
  })
})
