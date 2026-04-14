import { useState, useCallback } from 'react'
import { Modal, Form, Input, Select, Button, message } from 'antd'
import type { ServiceAsset } from '../../types'
import * as assetsApi from '../../api/assets'

interface ApiCreateFormProps {
  open: boolean
  onClose: () => void
  onCreated: (id: number) => void
}

interface ServiceCreateFormProps {
  open: boolean
  onClose: () => void
  onCreated: (id: number) => void
}

interface DbTableCreateFormProps {
  open: boolean
  onClose: () => void
  onCreated: (id: number) => void
}

/**
 * API 内联创建弹窗
 * 字段: httpMethod (GET/POST/PUT/DELETE) + path + serviceId
 */
export function ApiCreateForm({ open, onClose, onCreated }: ApiCreateFormProps) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [services, setServices] = useState<ServiceAsset[]>([])
  const [loadingServices, setLoadingServices] = useState(false)

  const loadServices = useCallback(async (query: string = '') => {
    try {
      setLoadingServices(true)
      const result = await assetsApi.listServices({ q: query, page: 1, size: 100 })
      setServices(result.content || [])
    } catch (error) {
      console.error('Failed to load services:', error)
      message.error('加载服务列表失败')
    } finally {
      setLoadingServices(false)
    }
  }, [])

  const handleSubmit = async (values: any) => {
    try {
      setLoading(true)
      const { httpMethod, path, serviceId } = values

      if (!httpMethod || !path || !serviceId) {
        message.error('请填写所有必填字段')
        return
      }

      const newApi = await assetsApi.createApi({
        httpMethod,
        path,
        serviceId,
        name: path,
      })

      message.success('接口创建成功')
      onCreated(newApi.id)
      form.resetFields()
      onClose()
    } catch (error) {
      console.error('Failed to create API:', error)
      message.error('接口创建失败')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen && services.length === 0) {
      loadServices()
    }
  }

  return (
    <Modal
      title="创建接口"
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={loading}>
          取消
        </Button>,
        <Button
          key="submit"
          type="primary"
          onClick={() => form.submit()}
          loading={loading}
        >
          确认创建
        </Button>,
      ]}
      width={520}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <Form.Item
          label="请求方法"
          name="httpMethod"
          rules={[{ required: true, message: '请选择请求方法' }]}
        >
          <Select
            options={[
              { label: 'GET', value: 'GET' },
              { label: 'POST', value: 'POST' },
              { label: 'PUT', value: 'PUT' },
              { label: 'DELETE', value: 'DELETE' },
            ]}
          />
        </Form.Item>

        <Form.Item
          label="API 路径"
          name="path"
          rules={[{ required: true, message: '请输入 API 路径' }]}
        >
          <Input placeholder="/api/xxx" />
        </Form.Item>

        <Form.Item
          label="归属服务"
          name="serviceId"
          rules={[{ required: true, message: '请选择归属服务' }]}
        >
          <Select
            placeholder="搜索或选择服务"
            loading={loadingServices}
            onDropdownVisibleChange={handleOpenChange}
            onSearch={loadServices}
            filterOption={false}
            options={services.map(s => ({
              label: s.name,
              value: s.id,
            }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}

/**
 * 服务内联创建弹窗
 * 字段: name
 */
export function ServiceCreateForm({ open, onClose, onCreated }: ServiceCreateFormProps) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (values: any) => {
    try {
      setLoading(true)
      const { name } = values

      if (!name) {
        message.error('请输入服务名称')
        return
      }

      const newService = await assetsApi.createService({ name })
      message.success('服务创建成功')
      onCreated(newService.id)
      form.resetFields()
      onClose()
    } catch (error) {
      console.error('Failed to create service:', error)
      message.error('服务创建失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      title="创建服务"
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={loading}>
          取消
        </Button>,
        <Button
          key="submit"
          type="primary"
          onClick={() => form.submit()}
          loading={loading}
        >
          确认创建
        </Button>,
      ]}
      width={420}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <Form.Item
          label="服务名称"
          name="name"
          rules={[{ required: true, message: '请输入服务名称' }]}
        >
          <Input placeholder="输入服务名称" />
        </Form.Item>
      </Form>
    </Modal>
  )
}

/**
 * 数据表内联创建弹窗
 * 字段: name + serviceId
 */
export function DbTableCreateForm({ open, onClose, onCreated }: DbTableCreateFormProps) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [services, setServices] = useState<ServiceAsset[]>([])
  const [loadingServices, setLoadingServices] = useState(false)

  const loadServices = useCallback(async (query: string = '') => {
    try {
      setLoadingServices(true)
      const result = await assetsApi.listServices({ q: query, page: 1, size: 100 })
      setServices(result.content || [])
    } catch (error) {
      console.error('Failed to load services:', error)
      message.error('加载服务列表失败')
    } finally {
      setLoadingServices(false)
    }
  }, [])

  const handleSubmit = async (values: any) => {
    try {
      setLoading(true)
      const { name, serviceId } = values

      if (!name || !serviceId) {
        message.error('请填写所有必填字段')
        return
      }

      const newTable = await assetsApi.createDbTable({ name, serviceId })
      message.success('数据表创建成功')
      onCreated(newTable.id)
      form.resetFields()
      onClose()
    } catch (error) {
      console.error('Failed to create DB table:', error)
      message.error('数据表创建失败')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen && services.length === 0) {
      loadServices()
    }
  }

  return (
    <Modal
      title="创建数据表"
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={loading}>
          取消
        </Button>,
        <Button
          key="submit"
          type="primary"
          onClick={() => form.submit()}
          loading={loading}
        >
          确认创建
        </Button>,
      ]}
      width={520}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
      >
        <Form.Item
          label="表名"
          name="name"
          rules={[{ required: true, message: '请输入表名' }]}
        >
          <Input placeholder="输入数据表名称" />
        </Form.Item>

        <Form.Item
          label="归属服务"
          name="serviceId"
          rules={[{ required: true, message: '请选择归属服务' }]}
        >
          <Select
            placeholder="搜索或选择服务"
            loading={loadingServices}
            onDropdownVisibleChange={handleOpenChange}
            onSearch={loadServices}
            filterOption={false}
            options={services.map(s => ({
              label: s.name,
              value: s.id,
            }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
