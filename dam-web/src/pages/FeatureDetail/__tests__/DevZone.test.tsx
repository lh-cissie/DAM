import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as assetsApi from '../../../api/assets'
import DevZone from '../DevZone'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listTechDocsByFeature: vi.fn(),
    createTechDoc: vi.fn(),
    deleteTechDoc: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

const mockDoc = {
  id: 1, featureId: 10, title: '精细化排单技术方案 v1',
  docUrl: 'https://confluence.example.com/xxx', content: '采用异步队列方案...',
}

beforeEach(() => {
  vi.mocked(assetsApi.listTechDocsByFeature).mockResolvedValue([])
})

describe('DevZone', () => {
  it('renders empty state when no docs', async () => {
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('暂无技术实现')).toBeInTheDocument())
  })

  it('renders tech doc card with title', async () => {
    vi.mocked(assetsApi.listTechDocsByFeature).mockResolvedValue([mockDoc])
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => expect(screen.getByText('精细化排单技术方案 v1')).toBeInTheDocument())
    expect(screen.getByText(/采用异步队列方案/)).toBeInTheDocument()
  })

  it('renders doc link when docUrl present', async () => {
    vi.mocked(assetsApi.listTechDocsByFeature).mockResolvedValue([mockDoc])
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => {
      const link = screen.getByRole('link')
      expect(link).toHaveAttribute('href', 'https://confluence.example.com/xxx')
    })
  })

  it('shows inline create form on "+ 新增" click', async () => {
    const user = userEvent.setup()
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => screen.getByText('暂无技术实现'))
    await user.click(screen.getByText('新增'))
    expect(screen.getByPlaceholderText('标题（选填）')).toBeInTheDocument()
  })

  it('calls createTechDoc on form save', async () => {
    const user = userEvent.setup()
    vi.mocked(assetsApi.createTechDoc).mockResolvedValue(mockDoc)
    renderWithQC(<DevZone featureId={10} />)
    await waitFor(() => screen.getByText('暂无技术实现'))
    await user.click(screen.getByText('新增'))
    await user.type(screen.getByPlaceholderText('标题（选填）'), '新方案标题')
    await user.click(screen.getByRole('button', { name: (n) => n.replace(/\s+/g, '') === '保存' }))
    await waitFor(() =>
      expect(assetsApi.createTechDoc).toHaveBeenCalledWith(
        expect.objectContaining({ title: '新方案标题', featureId: 10 })
      )
    )
  })
})
