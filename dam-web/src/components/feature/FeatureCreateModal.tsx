import { useState, useRef, useCallback, useEffect } from 'react'
import { Modal, Button, Input, message, Spin, Select, Divider } from 'antd'
import { CloseOutlined, PlusOutlined } from '@ant-design/icons'
import type { Feature, EntityType } from '../../types'
import { createFeature, search, createRequirement, createRelation } from '../../api/assets'
import * as assetsApi from '../../api/assets'
import { ApiCreateForm, ServiceCreateForm, DbTableCreateForm } from './InlineCreateForms'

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

interface AssetSelectWithCreateProps {
  label: string
  entityType: 'API' | 'SERVICE' | 'DB_TABLE'
  selectedIds: number[]
  onChange: (ids: number[]) => void
  onCreateInline?: (type: 'API' | 'SERVICE' | 'DB_TABLE') => void
}

interface SearchResult {
  entityType: EntityType
  id: number
  name: string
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

export function AssetSelectWithCreate({
  label,
  entityType,
  selectedIds,
  onChange,
  onCreateInline,
}: AssetSelectWithCreateProps) {
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const getAssetTypeLabel = (type: 'API' | 'SERVICE' | 'DB_TABLE'): string => {
    switch (type) {
      case 'API':
        return '接口'
      case 'SERVICE':
        return '服务'
      case 'DB_TABLE':
        return '数据表'
      default:
        return '资产'
    }
  }

  const handleSearch = useCallback((query: string) => {
    // Clear previous timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current)
    }

    // Don't search for empty query
    if (!query.trim()) {
      setSearchResults([])
      setIsSearching(false)
      return
    }

    // Set 300ms debounce
    setIsSearching(true)
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const result = await search(query)
        // Filter results by entityType
        const filtered = result.results.filter(r => r.entityType === entityType)
        setSearchResults(filtered)
      } catch (error) {
        console.error('Search failed:', error)
        setSearchResults([])
      } finally {
        setIsSearching(false)
      }
    }, 300)
  }, [entityType])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }
    }
  }, [])

  const selectOptions = searchResults
    .filter(r => !selectedIds.includes(r.id))
    .map(r => ({
      label: r.name,
      value: r.id,
    }))

  const handleDropdownRender = (menu: React.ReactNode) => (
    <div>
      {menu}
      <Divider style={{ margin: '8px 0' }} />
      <Button
        type="text"
        block
        onClick={() => {
          if (onCreateInline) {
            onCreateInline(entityType)
          }
        }}
        icon={<PlusOutlined />}
        style={{ textAlign: 'left' }}
        data-testid={`create-inline-${entityType.toLowerCase()}`}
      >
        新建{getAssetTypeLabel(entityType)}
      </Button>
    </div>
  )

  return (
    <div style={{ marginBottom: 16 }} data-testid={`asset-select-${entityType.toLowerCase()}`}>
      <div style={{ marginBottom: 8 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
      </div>
      <Select
        mode="multiple"
        placeholder={`选择已有${getAssetTypeLabel(entityType)}或新建`}
        value={selectedIds}
        onChange={onChange}
        onSearch={handleSearch}
        options={selectOptions}
        loading={isSearching}
        filterOption={false}
        notFoundContent={isSearching ? '搜索中...' : '暂无结果'}
        dropdownRender={handleDropdownRender}
        style={{ width: '100%' }}
        data-testid={`asset-select-input-${entityType.toLowerCase()}`}
      />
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

  // 内联创建表单状态
  const [inlineCreateType, setInlineCreateType] = useState<'API' | 'SERVICE' | 'DB_TABLE' | null>(null)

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

  const handleSubmit = async () => {
    // 步骤 1: 校验
    if (!formState.name.trim()) {
      message.error('请输入功能名称')
      return
    }

    try {
      setIsLoading(true)

      // 步骤 2: 创建 Feature
      const newFeature = await createFeature({
        name: formState.name,
        description: formState.description || undefined,
        applicationId: formState.applicationId,
      })

      const featureId = newFeature.id

      // 步骤 3: 并行创建需求和关联关系
      const requirementPromises = formState.requirements.map(req =>
        assetsApi.createRequirement({
          featureId,
          title: req.title,
          content: req.content,
        })
      )

      const relationPromises: Promise<any>[] = []

      // 添加 API 关联
      formState.apiIds.forEach(apiId => {
        relationPromises.push(
          assetsApi.createRelation({
            sourceType: 'FEATURE',
            sourceId: featureId,
            relationType: 'DESCRIBES',
            targetType: 'API',
            targetId: apiId,
          })
        )
      })

      // 添加 SERVICE 关联
      formState.serviceIds.forEach(serviceId => {
        relationPromises.push(
          assetsApi.createRelation({
            sourceType: 'FEATURE',
            sourceId: featureId,
            relationType: 'DESCRIBES',
            targetType: 'SERVICE',
            targetId: serviceId,
          })
        )
      })

      // 添加 DB_TABLE 关联
      formState.dbTableIds.forEach(tableId => {
        relationPromises.push(
          assetsApi.createRelation({
            sourceType: 'FEATURE',
            sourceId: featureId,
            relationType: 'DESCRIBES',
            targetType: 'DB_TABLE',
            targetId: tableId,
          })
        )
      })

      const allPromises = [...requirementPromises, ...relationPromises]

      if (allPromises.length === 0) {
        // 没有需求和关联，直接成功
        message.success('功能创建成功')
        resetModal()
        onCreated(featureId)
        return
      }

      const results = await Promise.allSettled(allPromises)
      const failedCount = results.filter(r => r.status === 'rejected').length

      if (failedCount === 0) {
        message.success('功能创建成功')
      } else {
        message.warning(`功能已创建，${failedCount} 条关联未能保存，可在详情页补充`)
      }

      resetModal()
      onCreated(featureId)
    } catch (error) {
      console.error('Feature creation failed:', error)
      message.error('功能创建失败')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateInline = (type: 'API' | 'SERVICE' | 'DB_TABLE') => {
    setInlineCreateType(type)
  }

  const handleInlineCreated = (id: number) => {
    if (inlineCreateType === 'API') {
      setFormState(prev => ({
        ...prev,
        apiIds: [...prev.apiIds, id],
      }))
    } else if (inlineCreateType === 'SERVICE') {
      setFormState(prev => ({
        ...prev,
        serviceIds: [...prev.serviceIds, id],
      }))
    } else if (inlineCreateType === 'DB_TABLE') {
      setFormState(prev => ({
        ...prev,
        dbTableIds: [...prev.dbTableIds, id],
      }))
    }
    setInlineCreateType(null)
  }

  const handleCloseInline = () => {
    setInlineCreateType(null)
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
    <>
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
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontWeight: 600 }}>功能名称</span>
                <span style={{ color: 'red' }}> *</span>
              </div>
              <Input
                placeholder="输入功能名称"
                value={formState.name}
                onChange={(e) => setFormState(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontWeight: 600 }}>描述</span>
              </div>
              <Input.TextArea
                placeholder="输入功能描述（可选）"
                value={formState.description}
                onChange={(e) => setFormState(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>

            <RequirementList
              requirements={formState.requirements}
              onChange={(reqs) => setFormState(prev => ({ ...prev, requirements: reqs }))}
            />

            <AssetSelectWithCreate
              label="关联接口"
              entityType="API"
              selectedIds={formState.apiIds}
              onChange={(ids) => setFormState(prev => ({ ...prev, apiIds: ids }))}
              onCreateInline={handleCreateInline}
            />

            <AssetSelectWithCreate
              label="关联服务"
              entityType="SERVICE"
              selectedIds={formState.serviceIds}
              onChange={(ids) => setFormState(prev => ({ ...prev, serviceIds: ids }))}
              onCreateInline={handleCreateInline}
            />

            <AssetSelectWithCreate
              label="关联数据表"
              entityType="DB_TABLE"
              selectedIds={formState.dbTableIds}
              onChange={(ids) => setFormState(prev => ({ ...prev, dbTableIds: ids }))}
              onCreateInline={handleCreateInline}
            />
          </div>
        </Spin>
      </Modal>

      {/* 内联创建表单 */}
      <ApiCreateForm
        open={inlineCreateType === 'API'}
        onClose={handleCloseInline}
        onCreated={handleInlineCreated}
      />
      <ServiceCreateForm
        open={inlineCreateType === 'SERVICE'}
        onClose={handleCloseInline}
        onCreated={handleInlineCreated}
      />
      <DbTableCreateForm
        open={inlineCreateType === 'DB_TABLE'}
        onClose={handleCloseInline}
        onCreated={handleInlineCreated}
      />
    </>
  )
}
