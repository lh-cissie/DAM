import { Form, Input, Modal } from 'antd'
import type { EntityType } from '../../types'

interface Props {
  open: boolean
  parentType: EntityType
  parentId: number
  childType: EntityType
  onClose: () => void
  onCreated: () => void
}

import {
  createApplication,
  createFeatureGroup,
  createFeature,
  createPage,
  createRequirement,
  createService,
  createApi,
  createDbTable,
  createTechDoc,
  createCodePath,
  createDomain,
  createProductLine,
} from '../../api/assets'
import { message } from 'antd'
import { useMutation } from '@tanstack/react-query'

type CreateData = { name?: string; title?: string; description?: string; [key: string]: unknown }

async function createAsset(childType: EntityType, parentType: EntityType, parentId: number, data: CreateData) {
  const withParent = { ...data }
  switch (childType) {
    case 'PRODUCT_LINE':
      return createProductLine(withParent)
    case 'APPLICATION':
      return createApplication({ ...withParent, productLineId: parentType === 'PRODUCT_LINE' ? parentId : undefined })
    case 'FEATURE_GROUP':
      return createFeatureGroup({ ...withParent, applicationId: parentType === 'APPLICATION' ? parentId : undefined })
    case 'FEATURE':
      return createFeature({
        ...withParent,
        applicationId: parentType === 'APPLICATION' ? parentId : undefined,
        featureGroupId: parentType === 'FEATURE_GROUP' ? parentId : undefined,
      })
    case 'PAGE':
      return createPage({ ...withParent, applicationId: parentType === 'APPLICATION' ? parentId : undefined })
    case 'REQUIREMENT':
      return createRequirement({ ...withParent, featureId: parentType === 'FEATURE' ? parentId : undefined })
    case 'DOMAIN':
      return createDomain(withParent)
    case 'SERVICE':
      return createService({ ...withParent, domainId: parentType === 'DOMAIN' ? parentId : undefined })
    case 'API':
      return createApi({ ...withParent, serviceId: parentType === 'SERVICE' ? parentId : undefined })
    case 'DB_TABLE':
      return createDbTable({ ...withParent, serviceId: parentType === 'SERVICE' ? parentId : undefined })
    case 'TECH_DOC':
      return createTechDoc(withParent)
    case 'CODE_PATH':
      return createCodePath({ ...withParent, serviceId: parentType === 'SERVICE' ? parentId : undefined })
    default:
      throw new Error(`Unsupported child type: ${childType}`)
  }
}

const ENTITY_LABELS: Record<EntityType, string> = {
  PRODUCT_LINE: '产品线',
  APPLICATION: '应用',
  FEATURE_GROUP: '功能分组',
  FEATURE: '特性',
  PAGE: '页面',
  REQUIREMENT: '需求',
  DOCUMENT: '产品文档',
  DOMAIN: '领域',
  SERVICE: '服务',
  API: '接口',
  DB_TABLE: '数据表',
  TECH_DOC: '技术文档',
  CODE_PATH: '代码路径',
}

export default function QuickCreateModal({ open, parentType, parentId, childType, onClose, onCreated }: Props) {
  const [form] = Form.useForm()
  const isRequirement = childType === 'REQUIREMENT'

  const mutation = useMutation({
    mutationFn: (data: CreateData) => createAsset(childType, parentType, parentId, data),
    onSuccess: () => {
      message.success('创建成功')
      form.resetFields()
      onCreated()
      onClose()
    },
    onError: () => message.error('创建失败'),
  })

  return (
    <Modal
      title={`新建${ENTITY_LABELS[childType] ?? childType}`}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={mutation.isPending}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={(values) => mutation.mutate(values as CreateData)}
      >
        {isRequirement ? (
          <>
            <Form.Item name="title" label="标题" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="content" label="内容" rules={[{ required: true }]}>
              <Input.TextArea rows={4} />
            </Form.Item>
          </>
        ) : (
          <>
            <Form.Item name="name" label="名称" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="description" label="描述">
              <Input.TextArea rows={3} />
            </Form.Item>
          </>
        )}
      </Form>
    </Modal>
  )
}
