import { useState } from 'react'
import {
  Modal,
  Steps,
  Upload,
  Button,
  Table,
  Select,
  Space,
  message,
  Input,
  Divider,
} from 'antd'
import { InboxOutlined } from '@ant-design/icons'
import type { UploadFile } from 'antd/es/upload'
import { useMutation, useQuery } from '@tanstack/react-query'
import http from '../../api/http'
import { listFeatures } from '../../api/assets'
import type { ApiAsset, Feature } from '../../types'

interface Props {
  open: boolean
  serviceId: number
  onClose: () => void
  onImported: () => void
}

interface SwaggerPreviewItem {
  tempId: string
  httpMethod: string
  path: string
  summary?: string
  featureId?: number
}

interface SwaggerPreviewResult {
  previewId: string
  items: SwaggerPreviewItem[]
}

export default function SwaggerImportModal({ open, serviceId, onClose, onImported }: Props) {
  const [step, setStep] = useState(0)
  const [fileContent, setFileContent] = useState<string>('')
  const [pasteContent, setPasteContent] = useState<string>('')
  const [preview, setPreview] = useState<SwaggerPreviewResult | null>(null)
  const [items, setItems] = useState<SwaggerPreviewItem[]>([])
  const [bulkFeatureId, setBulkFeatureId] = useState<number | undefined>()

  const { data: features = [] } = useQuery({
    queryKey: ['features-list'],
    queryFn: () => listFeatures({ size: 500 }).then(r => r.content),
  })

  const featureOptions = features.map((f: Feature) => ({ value: f.id, label: f.name }))

  const previewMutation = useMutation({
    mutationFn: (jsonContent: string) =>
      http
        .post<SwaggerPreviewResult>('/api/v1/apis/import/swagger', {
          serviceId,
          content: jsonContent,
        })
        .then(r => r.data),
    onSuccess: (data) => {
      setPreview(data)
      setItems(data.items)
      setStep(1)
    },
    onError: () => message.error('解析 Swagger 文件失败'),
  })

  const confirmMutation = useMutation({
    mutationFn: () =>
      http
        .post('/api/v1/apis/import/swagger/confirm', {
          previewId: preview?.previewId,
          serviceId,
          items: items.map(i => ({ tempId: i.tempId, featureId: i.featureId })),
        })
        .then(r => r.data),
    onSuccess: () => {
      message.success('接口导入成功')
      onImported()
      resetModal()
    },
    onError: () => message.error('确认导入失败'),
  })

  const resetModal = () => {
    setStep(0)
    setFileContent('')
    setPasteContent('')
    setPreview(null)
    setItems([])
    setBulkFeatureId(undefined)
  }

  const handleClose = () => {
    resetModal()
    onClose()
  }

  const handleUpload = (file: UploadFile) => {
    const reader = new FileReader()
    reader.onload = e => {
      const content = e.target?.result as string
      setFileContent(content)
    }
    reader.readAsText(file as unknown as Blob)
    return false // Prevent auto-upload
  }

  const handlePreview = () => {
    const content = fileContent || pasteContent
    if (!content.trim()) {
      message.warning('请上传文件或粘贴 JSON 内容')
      return
    }
    previewMutation.mutate(content)
  }

  const setItemFeature = (tempId: string, featureId: number | undefined) => {
    setItems(prev =>
      prev.map(item => (item.tempId === tempId ? { ...item, featureId } : item))
    )
  }

  const applyBulkFeature = () => {
    if (bulkFeatureId === undefined) return
    setItems(prev => prev.map(item => ({ ...item, featureId: bulkFeatureId })))
  }

  const previewColumns = [
    { title: '方法', dataIndex: 'httpMethod', width: 80, render: (m: string) => <span style={{ fontWeight: 600, color: '#1677ff' }}>{m}</span> },
    { title: '路径', dataIndex: 'path', ellipsis: true },
    { title: '描述', dataIndex: 'summary', ellipsis: true },
    {
      title: '关联 Feature',
      dataIndex: 'featureId',
      width: 200,
      render: (val: number | undefined, record: SwaggerPreviewItem) => (
        <Select
          value={val}
          style={{ width: 180 }}
          allowClear
          placeholder="可选"
          options={featureOptions}
          onChange={v => setItemFeature(record.tempId, v)}
          showSearch
          filterOption={(input, opt) =>
            (opt?.label as string)?.toLowerCase().includes(input.toLowerCase())
          }
        />
      ),
    },
  ]

  const steps = [
    {
      title: '上传',
      content: (
        <div>
          <Upload.Dragger
            accept=".json,.yaml,.yml"
            beforeUpload={handleUpload as (file: UploadFile) => boolean}
            maxCount={1}
            showUploadList
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">点击或拖拽 Swagger/OpenAPI JSON 文件</p>
            <p className="ant-upload-hint">支持 .json / .yaml / .yml 格式</p>
          </Upload.Dragger>
          <Divider>或直接粘贴 JSON</Divider>
          <Input.TextArea
            rows={6}
            placeholder="粘贴 Swagger JSON 内容..."
            value={pasteContent}
            onChange={e => setPasteContent(e.target.value)}
          />
        </div>
      ),
    },
    {
      title: '预览分配',
      content: (
        <div>
          <Space style={{ marginBottom: 12 }}>
            <span>批量设置 Feature：</span>
            <Select
              style={{ width: 200 }}
              placeholder="选择 Feature"
              options={featureOptions}
              value={bulkFeatureId}
              onChange={setBulkFeatureId}
              allowClear
              showSearch
              filterOption={(input, opt) =>
                (opt?.label as string)?.toLowerCase().includes(input.toLowerCase())
              }
            />
            <Button onClick={applyBulkFeature} disabled={bulkFeatureId === undefined}>
              应用到全部
            </Button>
          </Space>
          <Table
            rowKey="tempId"
            dataSource={items}
            columns={previewColumns}
            size="small"
            pagination={{ pageSize: 10 }}
            scroll={{ y: 300 }}
          />
        </div>
      ),
    },
    {
      title: '确认',
      content: (
        <div>
          <p>
            共导入 <strong>{items.length}</strong> 个接口，其中{' '}
            <strong>{items.filter(i => i.featureId).length}</strong> 个已关联 Feature。
          </p>
          <p>确认后将保存所有接口到服务 #{serviceId}。</p>
        </div>
      ),
    },
  ]

  const footerButtons = () => {
    if (step === 0) {
      return [
        <Button key="cancel" onClick={handleClose}>
          取消
        </Button>,
        <Button
          key="next"
          type="primary"
          onClick={handlePreview}
          loading={previewMutation.isPending}
        >
          解析预览
        </Button>,
      ]
    }
    if (step === 1) {
      return [
        <Button key="back" onClick={() => setStep(0)}>
          上一步
        </Button>,
        <Button key="next" type="primary" onClick={() => setStep(2)}>
          下一步
        </Button>,
      ]
    }
    return [
      <Button key="back" onClick={() => setStep(1)}>
        上一步
      </Button>,
      <Button
        key="confirm"
        type="primary"
        onClick={() => confirmMutation.mutate()}
        loading={confirmMutation.isPending}
      >
        确认导入
      </Button>,
    ]
  }

  return (
    <Modal
      title="导入 Swagger 接口"
      open={open}
      onCancel={handleClose}
      width={800}
      footer={footerButtons()}
      destroyOnClose
    >
      <Steps current={step} items={steps.map(s => ({ title: s.title }))} style={{ marginBottom: 24 }} />
      {steps[step].content}
    </Modal>
  )
}
