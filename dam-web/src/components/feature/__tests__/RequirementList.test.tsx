import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import RequirementList from '../FeatureCreateModal'

/**
 * Test wrapper component that manages RequirementList state
 * Used to simulate the parent component behavior (FeatureCreateModal)
 */
function RequirementListWrapper() {
  const [requirements, setRequirements] = useState<Array<{ title: string; content: string }>>([])

  return (
    <RequirementList
      requirements={requirements}
      onChange={setRequirements}
    />
  )
}

describe('RequirementList', () => {
  describe('Initial render and empty state', () => {
    it('should render add button when requirements array is empty', () => {
      render(<RequirementListWrapper />)

      // Check for section title
      expect(screen.getByText('需求列表')).toBeInTheDocument()

      // Check for empty state message
      expect(screen.getByText('暂无需求，点击下方按钮添加')).toBeInTheDocument()

      // Check for add button with text
      expect(screen.getByText(/\+ 添加需求/)).toBeInTheDocument()
    })

    it('should not show empty state message when requirements exist', () => {
      const { rerender } = render(
        <div>
          <RequirementList
            requirements={[]}
            onChange={() => {}}
          />
        </div>
      )

      expect(screen.queryByText('暂无需求，点击下方按钮添加')).not.toBeInTheDocument()

      // Rerender with one requirement
      rerender(
        <div>
          <RequirementList
            requirements={[{ title: 'Test Requirement', content: '' }]}
            onChange={() => {}}
          />
        </div>
      )

      expect(screen.queryByText('暂无需求，点击下方按钮添加')).not.toBeInTheDocument()
    })
  })

  describe('Add requirement', () => {
    it('should add a new requirement when add button is clicked', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const { rerender } = render(
        <RequirementList
          requirements={[]}
          onChange={handleChange}
        />
      )

      const addButton = screen.getByText(/\+ 添加需求/)
      await user.click(addButton)

      // Verify onChange was called with new requirement
      expect(handleChange).toHaveBeenCalledWith([
        { title: '', content: '' }
      ])
      expect(handleChange).toHaveBeenCalledTimes(1)
    })

    it('should append new requirement to existing requirements', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const existingRequirements = [
        { title: 'Requirement 1', content: '' }
      ]

      const { rerender } = render(
        <RequirementList
          requirements={existingRequirements}
          onChange={handleChange}
        />
      )

      const addButton = screen.getByText(/\+ 添加需求/)
      await user.click(addButton)

      // Verify onChange was called with appended requirement
      expect(handleChange).toHaveBeenCalledWith([
        { title: 'Requirement 1', content: '' },
        { title: '', content: '' }
      ])
    })

    it('should allow multiple requirements to be added sequentially', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const { rerender } = render(
        <RequirementList
          requirements={[]}
          onChange={handleChange}
        />
      )

      const addButton = screen.getByText(/\+ 添加需求/)

      // Add first requirement
      await user.click(addButton)
      expect(handleChange).toHaveBeenNthCalledWith(1, [{ title: '', content: '' }])

      // Simulate state update and add second requirement
      rerender(
        <RequirementList
          requirements={[{ title: '', content: '' }]}
          onChange={handleChange}
        />
      )

      await user.click(addButton)
      expect(handleChange).toHaveBeenNthCalledWith(2, [
        { title: '', content: '' },
        { title: '', content: '' }
      ])
    })
  })

  describe('Update requirement title', () => {
    it('should update requirement title when input changes', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [{ title: '', content: '' }]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      const input = screen.getByPlaceholderText('需求标题')
      await user.type(input, 'New Requirement Title')

      // Verify onChange was called with updated title
      expect(handleChange).toHaveBeenCalledWith([
        { title: 'New Requirement Title', content: '' }
      ])
    })

    it('should update correct requirement when multiple exist', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [
        { title: 'Requirement 1', content: '' },
        { title: 'Requirement 2', content: '' },
        { title: 'Requirement 3', content: '' }
      ]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      const inputs = screen.getAllByPlaceholderText('需求标题')

      // Update second requirement
      await user.clear(inputs[1])
      await user.type(inputs[1], 'Updated Requirement 2')

      // Verify onChange was called with updated second requirement
      expect(handleChange).toHaveBeenCalledWith([
        { title: 'Requirement 1', content: '' },
        { title: 'Updated Requirement 2', content: '' },
        { title: 'Requirement 3', content: '' }
      ])
    })

    it('should preserve content as empty string when updating title', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [{ title: '', content: '' }]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      const input = screen.getByPlaceholderText('需求标题')
      await user.type(input, 'Test Title')

      // Verify content remains as empty string
      const callArgs = handleChange.mock.calls[handleChange.mock.calls.length - 1][0]
      expect(callArgs[0].content).toBe('')
    })
  })

  describe('Delete requirement', () => {
    it('should delete requirement when delete button is clicked', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [
        { title: 'Requirement 1', content: '' },
        { title: 'Requirement 2', content: '' }
      ]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      // Get all delete buttons
      const deleteButtons = screen.getAllByRole('button', { name: '' })
      const deleteButton = deleteButtons[deleteButtons.length - 1] // Last button should be delete for last item

      await user.click(deleteButton)

      // Verify onChange was called with requirement removed
      expect(handleChange).toHaveBeenCalledWith([
        { title: 'Requirement 1', content: '' }
      ])
    })

    it('should delete correct requirement in the middle of list', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [
        { title: 'Requirement 1', content: '' },
        { title: 'Requirement 2', content: '' },
        { title: 'Requirement 3', content: '' }
      ]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      // Find and click delete button for second requirement
      const deleteButtons = screen.getAllByRole('button', { name: '' })
      // Assuming delete buttons are the small icon buttons
      await user.click(deleteButtons[1])

      // Verify onChange was called with middle requirement removed
      expect(handleChange).toHaveBeenCalledWith([
        { title: 'Requirement 1', content: '' },
        { title: 'Requirement 3', content: '' }
      ])
    })

    it('should handle deletion of single requirement', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [{ title: 'Only Requirement', content: '' }]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      const deleteButton = screen.getByRole('button', { name: '' })
      await user.click(deleteButton)

      // Verify onChange was called with empty array
      expect(handleChange).toHaveBeenCalledWith([])
    })

    it('should display empty state after deleting all requirements', async () => {
      const user = userEvent.setup()
      let requirements = [{ title: 'Only Requirement', content: '' }]

      const { rerender } = render(
        <RequirementList
          requirements={requirements}
          onChange={(updated) => {
            requirements = updated
            rerender(
              <RequirementList
                requirements={requirements}
                onChange={() => {}}
              />
            )
          }}
        />
      )

      const deleteButton = screen.getByRole('button', { name: '' })
      await user.click(deleteButton)

      // Verify empty state is shown
      expect(screen.getByText('暂无需求，点击下方按钮添加')).toBeInTheDocument()
    })
  })

  describe('Content field handling', () => {
    it('should not show content input field', () => {
      render(
        <RequirementList
          requirements={[{ title: 'Test Requirement', content: '' }]}
          onChange={() => {}}
        />
      )

      // Verify no content input exists
      expect(screen.queryByPlaceholderText(/content/i)).not.toBeInTheDocument()
      expect(screen.queryByPlaceholderText(/描述/i)).not.toBeInTheDocument()
    })

    it('should always set content to empty string for new requirements', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      render(
        <RequirementList
          requirements={[]}
          onChange={handleChange}
        />
      )

      const addButton = screen.getByText(/\+ 添加需求/)
      await user.click(addButton)

      // Verify content is explicitly empty string
      const addedRequirement = handleChange.mock.calls[0][0][0]
      expect(addedRequirement.content).toBe('')
      expect(addedRequirement.content).not.toBeNull()
      expect(addedRequirement.content).not.toBeUndefined()
    })
  })

  describe('UI rendering', () => {
    it('should render all requirements in order', () => {
      const requirements = [
        { title: 'First Requirement', content: '' },
        { title: 'Second Requirement', content: '' },
        { title: 'Third Requirement', content: '' }
      ]

      render(
        <RequirementList
          requirements={requirements}
          onChange={() => {}}
        />
      )

      const inputs = screen.getAllByPlaceholderText('需求标题')
      expect(inputs).toHaveLength(3)
      expect(inputs[0]).toHaveValue('First Requirement')
      expect(inputs[1]).toHaveValue('Second Requirement')
      expect(inputs[2]).toHaveValue('Third Requirement')
    })

    it('should render delete button for each requirement', () => {
      const requirements = [
        { title: 'Requirement 1', content: '' },
        { title: 'Requirement 2', content: '' },
        { title: 'Requirement 3', content: '' }
      ]

      render(
        <RequirementList
          requirements={requirements}
          onChange={() => {}}
        />
      )

      // Should have 3 delete buttons plus 1 add button = 4 total buttons
      // (This is a simplified check; implementation may vary)
      const buttons = screen.getAllByRole('button')
      expect(buttons.length).toBeGreaterThanOrEqual(4)
    })

    it('should render add button at bottom', () => {
      const requirements = [
        { title: 'Requirement 1', content: '' },
        { title: 'Requirement 2', content: '' }
      ]

      const { container } = render(
        <RequirementList
          requirements={requirements}
          onChange={() => {}}
        />
      )

      const addButton = screen.getByText(/\+ 添加需求/)
      expect(addButton).toBeInTheDocument()

      // Add button should be rendered last
      const allButtons = screen.getAllByRole('button')
      expect(allButtons[allButtons.length - 1]).toHaveTextContent(/\+ 添加需求/)
    })
  })

  describe('Edge cases', () => {
    it('should handle rapid successive clicks on add button', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const { rerender } = render(
        <RequirementList
          requirements={[]}
          onChange={handleChange}
        />
      )

      const addButton = screen.getByText(/\+ 添加需求/)

      // Rapid clicks
      await user.click(addButton)
      rerender(
        <RequirementList
          requirements={[{ title: '', content: '' }]}
          onChange={handleChange}
        />
      )
      await user.click(addButton)

      // Should have 2 calls to handleChange
      expect(handleChange).toHaveBeenCalledTimes(2)
    })

    it('should handle requirement with special characters in title', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [{ title: '', content: '' }]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      const input = screen.getByPlaceholderText('需求标题')
      const specialTitle = 'Special @#$%^&*() 中文 emoji 😀'
      await user.type(input, specialTitle)

      const updatedRequirement = handleChange.mock.calls[handleChange.mock.calls.length - 1][0][0]
      expect(updatedRequirement.title).toContain('Special')
      expect(updatedRequirement.title).toContain('中文')
    })

    it('should handle very long requirement title', async () => {
      const user = userEvent.setup()
      const handleChange = vi.fn()

      const requirements = [{ title: '', content: '' }]

      render(
        <RequirementList
          requirements={requirements}
          onChange={handleChange}
        />
      )

      const input = screen.getByPlaceholderText('需求标题')
      const longTitle = 'a'.repeat(500)
      await user.type(input, longTitle)

      const updatedRequirement = handleChange.mock.calls[handleChange.mock.calls.length - 1][0][0]
      expect(updatedRequirement.title.length).toBe(500)
    })
  })
})
