import { useState } from 'react'
import { Modal, Steps, Input, Table, Button, message } from 'antd'
import { useMutation } from '@tanstack/react-query'
import http from '../../api/http'

interface Props {
  open: boolean
  serviceId: number
  onClose: () => void
  onImported: () => void
}

interface DdlPreviewTable {
  tempId: string
  tableName: string
  ddl: string
  columnCount: number
}

interface DdlPreviewResult {
  previewId: string
  tables: DdlPreviewTable[]
}

export default function DdlImportModal({ open, serviceId, onClose, onImported }: Props) {
  const [step, setStep] = useState(0)
  const [ddlText, setDdlText] = useState('')
  const [preview, setPreview] = useState<DdlPreviewResult | null>(null)

  const previewMutation = useMutation({
    mutationFn: () =>
      http
        .post<DdlPreviewResult>('/api/v1/db-tables/import/ddl', {
          serviceId,
          ddl: ddlText,
        })
        .then(r => r.data),
    onSuccess: (data) => {
      setPreview(data)
      setStep(1)
    },
    onError: () => message.error('DDL 解析失败'),
  })

  const confirmMutation = useMutation({
    mutationFn: () =>
      http
        .post('/api/v1/db-tables/import/ddl/confirm', {
          previewId: preview?.previewId,
          serviceId,
        })
        .then(r => r.data),
    onSuccess: () => {
      message.success('数据表导入成功')
      onImported()
      resetModal()
    },
    onError: () => message.error('确认导入失败'),
  })

  const resetModal = () => {
    setStep(0)
    setDdlText('')
    setPreview(null)
  }

  const handleClose = () => {
    resetModal()
    onClose()
  }

  const previewColumns = [
    { title: '表名', dataIndex: 'tableName' },
    { title: '列数', dataIndex: 'columnCount', width: 80 },
    {
      title: 'DDL 预览',
      dataIndex: 'ddl',
      render: (ddl: string) => (
        <pre style={{ margin: 0, fontSize: 11, maxHeight: 80, overflow: 'auto', background: '#f5f5f5', padding: 4, borderRadius: 4 }}>
          {ddl.slice(0, 200)}
          {ddl.length > 200 ? '...' : ''}
        </pre>
      ),
    },
  ]

  const steps = [
    {
      title: '粘贴 DDL',
      content: (
        <div>
          <p style={{ color: '#8c8c8c', marginBottom: 8 }}>
            请粘贴 CREATE TABLE 语句（支持多个表，分号分隔）
          </p>
          <Input.TextArea
            rows={12}
            placeholder={`CREATE TABLE users (\n  id BIGINT PRIMARY KEY,\n  name VARCHAR(100)\n);\n\nCREATE TABLE orders (...);`}
            value={ddlText}
            onChange={e => setDdlText(e.target.value)}
            style={{ fontFamily: 'monospace', fontSize: 13 }}
          />
        </div>
      ),
    },
    {
      title: '确认导入',
      content: (
        <div>
          <p>
            共解析出 <strong>{preview?.tables.length ?? 0}</strong> 张数据表，将导入到服务 #{serviceId}。
          </p>
          <Table
            rowKey="tempId"
            dataSource={preview?.tables ?? []}
            columns={previewColumns}
            size="small"
            pagination={false}
            scroll={{ y: 300 }}
          />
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
          key="parse"
          type="primary"
          onClick={() => {
            if (!ddlText.trim()) {
              message.warning('请先输入 DDL 内容')
              return
            }
            previewMutation.mutate()
          }}
          loading={previewMutation.isPending}
        >
          解析预览
        </Button>,
      ]
    }
    return [
      <Button key="back" onClick={() => setStep(0)}>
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
      title="导入 DDL 数据表"
      open={open}
      onCancel={handleClose}
      width={700}
      footer={footerButtons()}
      destroyOnClose
    >
      <Steps current={step} items={steps.map(s => ({ title: s.title }))} style={{ marginBottom: 24 }} />
      {steps[step].content}
    </Modal>
  )
}
