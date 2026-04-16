import { render, screen } from '@testing-library/react'
import ZoneSection from '../ZoneSection'

describe('ZoneSection', () => {
  it('renders label and children', () => {
    render(
      <ZoneSection color="blue" label="产品侧">
        <div>test content</div>
      </ZoneSection>
    )
    expect(screen.getByText('产品侧')).toBeInTheDocument()
    expect(screen.getByText('test content')).toBeInTheDocument()
  })

  it('renders sublabel when provided', () => {
    render(
      <ZoneSection color="purple" label="跨侧" sublabel="研发建立，产研共见">
        <div />
      </ZoneSection>
    )
    expect(screen.getByText('研发建立，产研共见')).toBeInTheDocument()
  })

  it('does not render sublabel element when omitted', () => {
    const { container } = render(
      <ZoneSection color="green" label="研发侧">
        <div />
      </ZoneSection>
    )
    // Sublabel span should not exist
    expect(container.querySelectorAll('span').length).toBeLessThanOrEqual(2)
  })
})
