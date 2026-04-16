import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as assetsApi from '../../../api/assets'
import ProductZone from '../ProductZone'

vi.mock('../../../api/assets', async () => {
  const actual = await vi.importActual('../../../api/assets')
  return {
    ...actual,
    listRequirements: vi.fn(),
    createRequirement: vi.fn(),
    deleteRequirement: vi.fn(),
    listDocuments: vi.fn(),
    createDocument: vi.fn(),
    deleteDocument: vi.fn(),
    updateFeature: vi.fn(),
  }
})

function renderWithQC(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

const mockRequirement = { id: 1, title: '用户登录需求', content: '', featureId: 10 }
const mockDocument = { id: 1, featureId: 10, title: '产品原型', docUrl: 'https://figma.com/xxx', description: '' }

beforeEach(() => {
  vi.mocked(assetsApi.listRequirements).mockResolvedValue({
    content: [], totalElements: 0, totalPages: 0, number: 0, size: 100,
  })
  vi.mocked(assetsApi.listDocuments).mockResolvedValue([])
})

describe('ProductZone', () => {
  it('renders empty state when no requirements', async () => {
    renderWithQC(<ProductZone featureId={10} description="测试描述" />)
    await waitFor(() => expect(screen.getByText('暂无需求')).toBeInTheDocument())
  })

  it('renders requirements when data loaded', async () => {
    vi.mocked(assetsApi.listRequirements).mockResolvedValue({
      content: [mockRequirement], totalElements: 1, totalPages: 1, number: 0, size: 100,
    })
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => expect(screen.getByText('用户登录需求')).toBeInTheDocument())
  })

  it('shows inline requirement form on "+ 新增" click', async () => {
    const user = userEvent.setup()
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => screen.getByText('暂无需求'))
    const addBtns = screen.getAllByText('新增')
    await user.click(addBtns[0])
    expect(screen.getByPlaceholderText('需求标题')).toBeInTheDocument()
  })

  it('calls createRequirement on form submit', async () => {
    const user = userEvent.setup()
    vi.mocked(assetsApi.createRequirement).mockResolvedValue(mockRequirement)
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => screen.getByText('暂无需求'))

    await user.click(screen.getAllByText('新增')[0])
    await user.type(screen.getByPlaceholderText('需求标题'), '新需求标题')
    await user.click(screen.getByText('保存'))

    await waitFor(() =>
      expect(assetsApi.createRequirement).toHaveBeenCalledWith({
        title: '新需求标题', content: '', featureId: 10,
      })
    )
  })

  it('renders documents when data loaded', async () => {
    vi.mocked(assetsApi.listDocuments).mockResolvedValue([mockDocument])
    renderWithQC(<ProductZone featureId={10} description="" />)
    await waitFor(() => expect(screen.getByText('产品原型')).toBeInTheDocument())
  })

  it('shows description and edit button', () => {
    renderWithQC(<ProductZone featureId={10} description="这是功能描述" />)
    expect(screen.getByText('这是功能描述')).toBeInTheDocument()
    expect(screen.getByText('编辑')).toBeInTheDocument()
  })

  it('shows textarea after clicking 编辑', async () => {
    const user = userEvent.setup()
    renderWithQC(<ProductZone featureId={10} description="原描述" />)
    await user.click(screen.getByText('编辑'))
    expect(screen.getByDisplayValue('原描述')).toBeInTheDocument()
    expect(screen.getByText('取消')).toBeInTheDocument()
  })

  it('cancel hides textarea', async () => {
    const user = userEvent.setup()
    renderWithQC(<ProductZone featureId={10} description="原描述" />)
    await user.click(screen.getByText('编辑'))
    await user.click(screen.getByText('取消'))
    expect(screen.queryByDisplayValue('原描述')).not.toBeInTheDocument()
    expect(screen.getByText('原描述')).toBeInTheDocument()
  })
})
