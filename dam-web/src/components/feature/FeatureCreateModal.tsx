import { useState } from 'react'
import { Modal, Button, message, Spin } from 'antd'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import type { Feature, Requirement, AssetRelation } from '../../types'
import { createFeature, createRequirement, createRelation } from '../../api/assets'

interface Props {
  open: boolean
  applicationId: number
  onClose: () => void
  onCreated?: (feature: Feature) => void
}

interface FormState {
  featureName: string
  featureDescription: string
  requirements: Array<{
    tempId: string
    title: string
    content: string
    sourceUrl?: string
  }>
  assetRelations: Array<{
    targetType: string
    targetId: number
    relationType: string
  }>
}

export default function FeatureCreateModal({
  open,
  applicationId,
  onClose,
  onCreated,
}: Props) {
  const navigate = useNavigate()
  const [formState, setFormState] = useState<FormState>({
    featureName: '',
    featureDescription: '',
    requirements: [],
    assetRelations: [],
  })
  const [isLoading, setIsLoading] = useState(false)

  const createFeatureMutation = useMutation({
    mutationFn: async (featureData: Partial<Feature>) =>
      createFeature(featureData),
    onSuccess: (feature) => {
      message.success('Feature 创建成功')
      if (onCreated) {
        onCreated(feature)
      }
      resetModal()
    },
    onError: () => {
      message.error('Feature 创建失败')
    },
  })

  const resetModal = () => {
    setFormState({
      featureName: '',
      featureDescription: '',
      requirements: [],
      assetRelations: [],
    })
    setIsLoading(false)
    onClose()
  }

  const handleClose = () => {
    resetModal()
  }

  const handleSubmit = async () => {
    if (!formState.featureName.trim()) {
      message.warning('请输入 Feature 名称')
      return
    }

    setIsLoading(true)

    try {
      const featureData: Partial<Feature> = {
        applicationId,
        name: formState.featureName,
        description: formState.featureDescription,
      }

      const createdFeature = await createFeature(featureData)
      message.success('Feature 创建成功')

      if (onCreated) {
        onCreated(createdFeature)
      }

      resetModal()
    } catch (error) {
      message.error('Feature 创建失败，请重试')
      setIsLoading(false)
    }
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
      width={800}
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
