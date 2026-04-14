import { useState } from 'react'
import { Modal, Button, message, Spin } from 'antd'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type { Feature, Requirement, AssetRelation } from '../../types'
import { createFeature, createRequirement, createRelation } from '../../api/assets'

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

export default function FeatureCreateModal({
  open,
  defaultApplicationId,
  onClose,
  onCreated,
}: Props) {
  const navigate = useNavigate()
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

  const createFeatureMutation = useMutation({
    mutationFn: async (featureData: Partial<Feature>) =>
      createFeature(featureData),
    onSuccess: (feature) => {
      message.success('Feature 创建成功')
      if (onCreated) {
        onCreated(feature.id!)
      }
      resetModal()
    },
    onError: () => {
      message.error('Feature 创建失败')
    },
  })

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
      loading={isLoading || createFeatureMutation.isPending}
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
          {/* Framework placeholder - actual form fields will be added in subsequent tasks */}
          <div style={{ color: '#8c8c8c', fontSize: 14 }}>
            表单框架已准备就绪，等待子组件集成
          </div>
        </div>
      </Spin>
    </Modal>
  )
}
