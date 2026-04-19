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
  Tag,
  Alert,
} from 'antd'
import { InboxOutlined } from '@ant-design/icons'
import type { UploadFile } from 'antd/es/upload'
import { useMutation, useQuery } from '@tanstack/react-query'
import { swaggerPreview, swaggerConfirm, listFeatures } from '../../api/assets'
import type { Feature, SwaggerApiItem, SwaggerPreviewResponse } from '../../types'

interface Props {
  open: boolean
  serviceId: number
  onClose: () => void
  onImported: () => void
}

// per-row feature assignment: apiIndex → featureId
type Associations = Record<number, number | undefined>

export default function SwaggerImportModal({ open, serviceId, onClose, onImported }: Props) {
  const [step, setStep] = useState(0)

  // Step 0 state
  const [sourceType, setSourceType] = useState<'url' | 'json' | 'yaml'>('json')
  const [content, setContent] = useState('')

  // Step 1 state
  const [preview, setPreview] = useState<SwaggerPreviewResponse | null>(null)
  const [associations, setAssociations] = useState<Associations>({})
  const [bulkFeatureId, setBulkFeatureId] = useState<number | undefined>()

  const { data: features = [] } = useQuery({
    queryKey: ['features-list-swagger'],
    queryFn: () => listFeatures({ size: 500 }).then(r => r.content),
  })

  const featureOptions = features.map((f: Feature) => ({ value: f.id, label: f.name }))

  const previewMutation = useMutation({
    mutationFn: () => swaggerPreview({ sourceType, content: content.trim(), serviceId }),
    onSuccess: (data) => {
      setPreview(data)
      setAssociations({})
      setStep(1)
    },
    onError: () => message.error('解析 Swagger 文件失败，请检查格式'),
  })

  const confirmMutation = useMutation({
    mutationFn: () => {
      if (!preview) return Promise.reject(new Error('no preview'))
      const newApis = preview.apis.filter(a => !a.alreadyExists)
      const assocList: Array<{ apiIndex: number; featureId: number }> = []
      newApis.forEach(a => {
        const fid = associations[a.index]
        if (fid !== undefined) assocList.push({ apiIndex: a.index, featureId: fid })
      })
      return swaggerConfirm({
        serviceId,
        apis: newApis.map(a => ({ index: a.index, httpMethod: a.httpMethod, path: a.path, description: a.description })),
        associations: assocList,
      })
    },
    onSuccess: (data) => {
      if (data) {
        message.success(`导入成功 ${data.created.length} 个接口，关联 ${data.relationsCreated} 条`)
      }
      onImported()
      resetModal()
    },
    onError: () => message.error('确认导入失败'),
  })

  const resetModal = () => {
    setStep(0)
    setContent('')
    setSourceType('json')
    setPreview(null)
    setAssociations({})
    setBulkFeatureId(undefined)
  }

  const handleClose = () => {
    resetModal()
    onClose()
  }

  const handleUpload = (file: UploadFile) => {
    const ext = (file.name ?? '').split('.').pop()?.toLowerCase()
    if (ext === 'yaml' || ext === 'yml') setSourceType('yaml')
    else setSourceType('json')
    const reader = new FileReader()
    reader.onload = e => setContent(e.target?.result as string)
    reader.readAsText(file as unknown as Blob)
    return false
  }

  const setItemFeature = (index: number, featureId: number | undefined) => {
    setAssociations(prev => ({ ...prev, [index]: featureId }))
  }

  const applyBulkFeature = () => {
    if (!preview || bulkFeatureId === undefined) return
    const next: Associations = {}
    preview.apis.filter(a => !a.alreadyExists).forEach(a => { next[a.index] = bulkFeatureId })
    setAssociations(next)
  }

  const previewColumns = [
    {
      title: '方法', dataIndex: 'httpMethod', width: 80,
      render: (m: string) => (
        <Tag style={{ margin: 0, fontSize: 10 }} color={
          m === 'GET' ? 'blue' : m === 'POST' ? 'green' : m === 'PUT' ? 'orange' : m === 'DELETE' ? 'red' : 'default'
        }>{m}</Tag>
      ),
    },
    { title: '路径', dataIndex: 'path', ellipsis: true },
    { title: '描述', dataIndex: 'description', ellipsis: true, width: 180 },
    {
      title: '状态', dataIndex: 'alreadyExists', width: 80,
      render: (v: boolean) => v ? <Tag color="warning">已存在</Tag> : <Tag color="success">新增</Tag>,
    },
    {
      title: '关联 Feature',
      dataIndex: 'index',
      width: 200,
      render: (idx: number, record: SwaggerApiItem) => record.alreadyExists ? (
        <span style={{ fontSize: 11, color: '#9CA3AF' }}>—</span>
      ) : (
        <Select
          value={associations[idx]}
          style={{ width: 180 }}
          allowClear
          placeholder="可选"
          options={featureOptions}
          onChange={v => setItemFeature(idx, v)}
          showSearch
          filterOption={(input, opt) => (opt?.label as string)?.toLowerCase().includes(input.toLowerCase())}
        />
      ),
    },
  ]

  const newCount = preview?.newCount ?? 0
  const existsCount = preview?.existsCount ?? 0

  const stepsConfig = [
    { title: '上传' },
    { title: '关联功能' },
    { title: '确认导入' },
  ]

  const stepContent = () => {
    if (step === 0) return (
      <div>
        <div style={{ marginBottom: 12 }}>
          <span style={{ marginRight: 8, fontSize: 13 }}>输入类型：</span>
          <Select value={sourceType} onChange={setSourceType} style={{ width: 120 }}
            options={[{ value: 'json', label: 'JSON 文件 / 粘贴' }, { value: 'yaml', label: 'YAML 文件' }, { value: 'url', label: 'Swagger URL' }]} />
        </div>
        {sourceType === 'url' ? (
          <Input placeholder="https://your-service/v3/api-docs" value={content} onChange={e => setContent(e.target.value)} />
        ) : (
          <>
            <Upload.Dragger
              accept=".json,.yaml,.yml"
              beforeUpload={handleUpload as (file: UploadFile) => boolean}
              maxCount={1}
              showUploadList
            >
              <p className="ant-upload-drag-icon"><InboxOutlined /></p>
              <p className="ant-upload-text">点击或拖拽 Swagger / OpenAPI 文件</p>
              <p className="ant-upload-hint">支持 .json / .yaml / .yml</p>
            </Upload.Dragger>
            <Divider>或直接粘贴 JSON/YAML</Divider>
            <Input.TextArea
              rows={6}
              placeholder="粘贴 Swagger JSON 或 YAML 内容..."
              value={content}
              onChange={e => setContent(e.target.value)}
            />
          </>
        )}
      </div>
    )

    if (step === 1) return (
      <div>
        {preview && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message={`共解析 ${preview.total} 个接口：${newCount} 个新增，${existsCount} 个已存在（将跳过）`}
          />
        )}
        <Space style={{ marginBottom: 12 }}>
          <span>批量关联 Feature：</span>
          <Select
            style={{ width: 200 }}
            placeholder="选择 Feature"
            options={featureOptions}
            value={bulkFeatureId}
            onChange={setBulkFeatureId}
            allowClear
            showSearch
            filterOption={(input, opt) => (opt?.label as string)?.toLowerCase().includes(input.toLowerCase())}
          />
          <Button onClick={applyBulkFeature} disabled={bulkFeatureId === undefined}>应用到全部新增接口</Button>
        </Space>
        <Table
          rowKey="index"
          dataSource={preview?.apis ?? []}
          columns={previewColumns}
          size="small"
          pagination={{ pageSize: 10 }}
          scroll={{ y: 300 }}
        />
      </div>
    )

    // step === 2
    const assocCount = Object.values(associations).filter(v => v !== undefined).length
    return (
      <div>
        <p>即将导入 <strong>{newCount}</strong> 个新接口到服务 #{serviceId}。</p>
        <p>其中 <strong>{assocCount}</strong> 个接口已关联 Feature。</p>
        {existsCount > 0 && <p style={{ color: '#fa8c16' }}>已存在的 <strong>{existsCount}</strong> 个接口将被跳过。</p>}
        <p>点击"确认导入"以提交。</p>
      </div>
    )
  }

  const footer = () => {
    if (step === 0) return [
      <Button key="cancel" onClick={handleClose}>取消</Button>,
      <Button key="next" type="primary" onClick={() => previewMutation.mutate()} loading={previewMutation.isPending} disabled={!content.trim()}>
        解析预览
      </Button>,
    ]
    if (step === 1) return [
      <Button key="back" onClick={() => setStep(0)}>上一步</Button>,
      <Button key="next" type="primary" onClick={() => setStep(2)} disabled={newCount === 0}>
        下一步
      </Button>,
    ]
    return [
      <Button key="back" onClick={() => setStep(1)}>上一步</Button>,
      <Button key="confirm" type="primary" onClick={() => confirmMutation.mutate()} loading={confirmMutation.isPending} disabled={newCount === 0}>
        确认导入
      </Button>,
    ]
  }

  return (
    <Modal
      title="导入 Swagger 接口"
      open={open}
      onCancel={handleClose}
      width={860}
      footer={footer()}
      destroyOnClose
    >
      <Steps current={step} items={stepsConfig} style={{ marginBottom: 24 }} />
      {stepContent()}
    </Modal>
  )
}

