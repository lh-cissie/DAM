import { render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import * as assetsApi from '../../../api/assets'
import CrossFeaturesZone from '../CrossFeaturesZone'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listRelations: vi.fn(),
    getFeature: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>{ui}</QueryClientProvider>
    </MemoryRouter>
  )
}

const mockFeature = { id: 5, name: '订单下单', applicationId: 1, description: '' }

beforeEach(() => {
  vi.mocked(assetsApi.listRelations).mockResolvedValue([])
  vi.mocked(assetsApi.getFeature).mockResolvedValue(mockFeature as any)
})

describe('CrossFeaturesZone', () => {
  it('renders section heading', async () => {
    renderWithQC(<CrossFeaturesZone serviceId={10} />)
    await waitFor(() => expect(screen.getByText('关联功能')).toBeInTheDocument())
  })

  it('shows empty state when no relations', async () => {
    renderWithQC(<CrossFeaturesZone serviceId={10} />)
    await waitFor(() => expect(screen.getByText('暂无关联功能')).toBeInTheDocument())
  })

  it('renders feature card when relation exists', async () => {
    vi.mocked(assetsApi.listRelations).mockResolvedValue([
      { id: 1, sourceType: 'FEATURE', sourceId: 5, relationType: 'CALLS', targetType: 'SERVICE', targetId: 10 } as any,
    ])
    renderWithQC(<CrossFeaturesZone serviceId={10} />)
    await waitFor(() => expect(screen.getByText('订单下单')).toBeInTheDocument())
  })

  it('shows relationType badge', async () => {
    vi.mocked(assetsApi.listRelations).mockResolvedValue([
      { id: 1, sourceType: 'FEATURE', sourceId: 5, relationType: 'CALLS', targetType: 'SERVICE', targetId: 10 } as any,
    ])
    renderWithQC(<CrossFeaturesZone serviceId={10} />)
    await waitFor(() => expect(screen.getByText(/CALLS/i)).toBeInTheDocument())
  })

  it('query uses targetType=SERVICE and targetId=serviceId', async () => {
    renderWithQC(<CrossFeaturesZone serviceId={42} />)
    await waitFor(() => expect(assetsApi.listRelations).toHaveBeenCalledWith(
      expect.objectContaining({ targetType: 'SERVICE', targetId: 42 })
    ))
  })
})
