import React, { useState } from 'react'
import {
  Button,
  Checkbox,
  Divider,
  Drawer,
  Input,
  Space,
  Typography,
} from 'antd'
import type { GraphNode, GraphEdge } from './useGraphData'

const { Text } = Typography

const ENTITY_TYPE_OPTIONS = [
  { label: '产品线', value: 'PRODUCT_LINE' },
  { label: '应用', value: 'APPLICATION' },
  { label: '特性', value: 'FEATURE' },
  { label: '页面', value: 'PAGE' },
  { label: '需求', value: 'REQUIREMENT' },
  { label: '业务域', value: 'DOMAIN' },
  { label: '服务', value: 'SERVICE' },
  { label: 'API', value: 'API' },
  { label: '数据表', value: 'DB_TABLE' },
  { label: '技术文档', value: 'TECH_DOC' },
  { label: '代码路径', value: 'CODE_PATH' },
]

const RELATION_TYPE_OPTIONS = [
  { label: 'CALLS', value: 'CALLS' },
  { label: 'DEPENDS_ON', value: 'DEPENDS_ON' },
  { label: 'READS', value: 'READS' },
  { label: 'WRITES', value: 'WRITES' },
  { label: 'OWNS', value: 'OWNS' },
  { label: 'MAPPED_TO', value: 'MAPPED_TO' },
  { label: 'DEFINES', value: 'DEFINES' },
  { label: 'DESCRIBES', value: 'DESCRIBES' },
]

const ALL_ENTITY_TYPES = ENTITY_TYPE_OPTIONS.map((o) => o.value)
const ALL_RELATION_TYPES = RELATION_TYPE_OPTIONS.map((o) => o.value)

interface Props {
  open: boolean
  onClose: () => void
  nodes: GraphNode[]
  edges: GraphEdge[]
  onFilterChange?: (
    hiddenEntityTypes: Set<string>,
    hiddenRelationTypes: Set<string>,
    keyword: string,
  ) => void
}

const FilterPanel: React.FC<Props> = ({ open, onClose, nodes, edges, onFilterChange }) => {
  const [selectedEntityTypes, setSelectedEntityTypes] = useState<string[]>(ALL_ENTITY_TYPES)
  const [selectedRelationTypes, setSelectedRelationTypes] = useState<string[]>(ALL_RELATION_TYPES)
  const [keyword, setKeyword] = useState('')

  const notifyChange = (
    entityTypes: string[],
    relationTypes: string[],
    kw: string,
  ) => {
    if (!onFilterChange) return
    const hiddenEntity = new Set(
      ALL_ENTITY_TYPES.filter((t) => !entityTypes.includes(t)),
    )
    const hiddenRelation = new Set(
      ALL_RELATION_TYPES.filter((r) => !relationTypes.includes(r)),
    )
    onFilterChange(hiddenEntity, hiddenRelation, kw)
  }

  const handleEntityChange = (values: string[]) => {
    setSelectedEntityTypes(values)
    notifyChange(values, selectedRelationTypes, keyword)
  }

  const handleRelationChange = (values: string[]) => {
    setSelectedRelationTypes(values)
    notifyChange(selectedEntityTypes, values, keyword)
  }

  const handleKeywordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const kw = e.target.value
    setKeyword(kw)
    notifyChange(selectedEntityTypes, selectedRelationTypes, kw)
  }

  const handleReset = () => {
    setSelectedEntityTypes(ALL_ENTITY_TYPES)
    setSelectedRelationTypes(ALL_RELATION_TYPES)
    setKeyword('')
    notifyChange(ALL_ENTITY_TYPES, ALL_RELATION_TYPES, '')
  }

  // count distinct entity types and relation types in data
  const entityTypesInData = new Set(nodes.map((n) => n.entityType))
  const relationTypesInData = new Set(edges.map((e) => e.relationType))

  return (
    <Drawer
      title="过滤图谱"
      placement="right"
      width={280}
      open={open}
      onClose={onClose}
      extra={
        <Button size="small" onClick={handleReset}>
          重置
        </Button>
      }
      styles={{
        header: { background: '#1E293B', borderBottom: '1px solid #334155', color: '#F1F5F9' },
        body: { background: '#1E293B', color: '#F1F5F9' },
      }}
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <div>
          <Input.Search
            placeholder="搜索节点名称..."
            value={keyword}
            onChange={handleKeywordChange}
            allowClear
          />
        </div>

        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <Text strong>实体类型</Text>
            <Space size="small">
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => handleEntityChange(ALL_ENTITY_TYPES)}
              >
                全选
              </Button>
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => handleEntityChange([])}
              >
                取消
              </Button>
            </Space>
          </div>
          <Checkbox.Group
            value={selectedEntityTypes}
            onChange={(values) => handleEntityChange(values as string[])}
          >
            <Space direction="vertical" size={4}>
              {ENTITY_TYPE_OPTIONS.map((opt) => (
                <Checkbox key={opt.value} value={opt.value}>
                  <Space>
                    {opt.label}
                    {entityTypesInData.has(opt.value) && (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        ({nodes.filter((n) => n.entityType === opt.value).length})
                      </Text>
                    )}
                  </Space>
                </Checkbox>
              ))}
            </Space>
          </Checkbox.Group>
        </div>

        <Divider style={{ margin: '4px 0' }} />

        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <Text strong>关系类型</Text>
            <Space size="small">
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => handleRelationChange(ALL_RELATION_TYPES)}
              >
                全选
              </Button>
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => handleRelationChange([])}
              >
                取消
              </Button>
            </Space>
          </div>
          <Checkbox.Group
            value={selectedRelationTypes}
            onChange={(values) => handleRelationChange(values as string[])}
          >
            <Space direction="vertical" size={4}>
              {RELATION_TYPE_OPTIONS.map((opt) => (
                <Checkbox key={opt.value} value={opt.value}>
                  <Space>
                    {opt.label}
                    {relationTypesInData.has(opt.value) && (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        ({edges.filter((e) => e.relationType === opt.value).length})
                      </Text>
                    )}
                  </Space>
                </Checkbox>
              ))}
            </Space>
          </Checkbox.Group>
        </div>
      </Space>
    </Drawer>
  )
}

export default FilterPanel
