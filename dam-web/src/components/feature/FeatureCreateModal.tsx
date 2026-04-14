import { useState } from 'react'
import { Modal, Button, Input, message, Spin } from 'antd'
import { CloseOutlined } from '@ant-design/icons'
import type { Feature } from '../../types'
import { createFeature } from '../../api/assets'

interface Props {
  open: boolean
  defaultApplicationId?: number
  onClose: () => void
  onCreated: (featureId: number) => void
}

interface FormState {
  name: string
  description: string
  applicationId?: number
  requirements: Array<{
    title: string
    content: string
  }>
  apiIds: number[]
  serviceIds: number[]
  dbTableIds: number[]
}

interface RequirementListProps {
  requirements: Array<{ title: string; content: string }>
  onChange: (requirements: Array<{ title: string; content: string }>) => void
}

export function RequirementList({ requirements, onChange }: RequirementListProps) {
  const handleAdd = () => {
    const newReq = { title: '', content: '' }
    onChange([...requirements, newReq])
  }

  const handleTitleChange = (index: number, newTitle: string) => {
    const updated = requirements.map((req, i) =>
      i === index ? { ...req, title: newTitle } : req
    )
    onChange(updated)
  }

  const handleDelete = (index: number) => {
    onChange(requirements.filter((_, i) => i !== index))
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ marginBottom: 8 }}>
        <span style={{ fontWeight: 600 }}>需求列表</span>
      </div>
      {requirements.length === 0 ? (
        <div style={{ color: '#8c8c8c', fontSize: 13, marginBottom: 8 }}>
          暂无需求，点击下方按钮添加
        </div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          {requirements.map((req, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Input
                placeholder="需求标题"
                value={req.title}
                onChange={(e) => handleTitleChange(idx, e.target.value)}
                style={{ flex: 1 }}
              />
              <Button
                type="text"
                danger
                data-testid={`delete-requirement-${idx}`}
                icon={<CloseOutlined />}
                onClick={() => handleDelete(idx)}
              />
            </div>
          ))}
        </div>
      )}
      <Button type="dashed" onClick={handleAdd} block>
        + 添加需求
      </Button>
    </div>
  )
}

export default function FeatureCreateModal({
  open,
  defaultApplicationId,
  onClose,
  onCreated,
}: Props) {
  const [formState, setFormState] = useState<FormState>({
    name: '',
    description: '',
    applicationId: defaultApplicationId,
    requirements: [],
    apiIds: [],
    serviceIds: [],
    dbTableIds: [],
  })
  const [isLoading, setIsLoading] = useState(false)

  // TODO: useMutation 将在 Task 7 实现提交逻辑时使用

  const resetModal = () => {
    setFormState({
      name: '',
      description: '',
      applicationId: defaultApplicationId,
      requirements: [],
      apiIds: [],
      serviceIds: [],
      dbTableIds: [],
    })
    setIsLoading(false)
    onClose()
  }

  const handleClose = () => {
    resetModal()
  }

  const handleSubmit = () => {
    // TODO: Implement submission logic in Task 7
  }

  const footerButtons = [
    <Button key="cancel" onClick={handleClose} disabled={isLoading}>
      取消
    </Button>,
    <Button
      key="submit"
      type="primary"
      onClick={handleSubmit}
      loading={isLoading}
    >
      创建
    </Button>,
  ]

  return (
    <Modal
      title="创建 Feature"
      open={open}
      onCancel={handleClose}
      footer={footerButtons}
      width={640}
      destroyOnClose
      centered
    >
      <Spin spinning={isLoading}>
        <div style={{ padding: '20px 0' }}>
          <RequirementList
            requirements={formState.requirements}
            onChange={(reqs) => setFormState(prev => ({ ...prev, requirements: reqs }))}
          />
        </div>
      </Spin>
    </Modal>
  )
}
