import { useState, useCallback } from 'react'
import { Tree, Dropdown, message, Popconfirm, Spin } from 'antd'
import type { DataNode, EventDataNode } from 'antd/es/tree'
import {
  AppstoreOutlined,
  CodeOutlined,
  ApiOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  FolderOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import {
  listProductLines,
  listApplications,
  listFeatures,
  listPages,
  listDomains,
  listServices,
  deleteProductLine,
  deleteApplication,
  deleteFeature,
  deletePage,
  deleteDomain,
  deleteService,
} from '../../api/assets'
import type { EntityType } from '../../types'
import QuickCreateModal from './QuickCreateModal'
import SwaggerImportModal from '../import/SwaggerImportModal'

interface TreeNodeData extends DataNode {
  entityType: EntityType
  pgId: number
  isLeaf?: boolean
}

const ICON_MAP: Partial<Record<EntityType, React.ReactNode>> = {
  PRODUCT_LINE: <AppstoreOutlined style={{ color: '#1677ff' }} />,
  APPLICATION: <AppstoreOutlined style={{ color: '#52c41a' }} />,
  FEATURE: <FolderOutlined style={{ color: '#faad14' }} />,
  PAGE: <FileTextOutlined style={{ color: '#722ed1' }} />,
  DOMAIN: <CodeOutlined style={{ color: '#1677ff' }} />,
  SERVICE: <ApiOutlined style={{ color: '#52c41a' }} />,
  DB_TABLE: <DatabaseOutlined style={{ color: '#f5222d' }} />,
  TECH_DOC: <FileTextOutlined style={{ color: '#8c8c8c' }} />,
}

interface ChildConfig {
  entityType: EntityType
  label: string
}

const CHILD_MAP: Partial<Record<EntityType, ChildConfig[]>> = {
  PRODUCT_LINE: [{ entityType: 'APPLICATION', label: '新建应用' }],
  APPLICATION: [
    { entityType: 'FEATURE', label: '新建特性' },
    { entityType: 'PAGE', label: '新建页面' },
  ],
  FEATURE: [{ entityType: 'REQUIREMENT', label: '新建需求' }],
  DOMAIN: [{ entityType: 'SERVICE', label: '新建服务' }],
  SERVICE: [
    { entityType: 'API', label: '新建接口' },
    { entityType: 'DB_TABLE', label: '新建数据表' },
  ],
}

async function deleteAsset(entityType: EntityType, id: number) {
  switch (entityType) {
    case 'PRODUCT_LINE': return deleteProductLine(id)
    case 'APPLICATION': return deleteApplication(id)
    case 'FEATURE': return deleteFeature(id)
    case 'PAGE': return deletePage(id)
    case 'DOMAIN': return deleteDomain(id)
    case 'SERVICE': return deleteService(id)
    default: throw new Error(`Delete not supported for ${entityType}`)
  }
}

interface Props {
  viewType: 'product' | 'dev'
}

export default function AssetTree({ viewType }: Props) {
  const navigate = useNavigate()
  const [treeData, setTreeData] = useState<TreeNodeData[]>([])
  const [loadedKeys, setLoadedKeys] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [contextMenu, setContextMenu] = useState<{
    node: TreeNodeData
    x: number
    y: number
  } | null>(null)
  const [createModal, setCreateModal] = useState<{
    parentType: EntityType
    parentId: number
    childType: EntityType
  } | null>(null)
  const [swaggerServiceId, setSwaggerServiceId] = useState<number | null>(null)

  // Build initial root nodes
  const loadRootNodes = useCallback(async () => {
    setLoading(true)
    try {
      if (viewType === 'product') {
        const result = await listProductLines({ size: 200 })
        setTreeData(
          result.content.map(pl => ({
            key: `PRODUCT_LINE_${pl.id}`,
            title: pl.name,
            icon: ICON_MAP['PRODUCT_LINE'],
            entityType: 'PRODUCT_LINE' as EntityType,
            pgId: pl.id,
            isLeaf: false,
          }))
        )
      } else {
        const result = await listDomains({ size: 200 })
        setTreeData(
          result.content.map(d => ({
            key: `DOMAIN_${d.id}`,
            title: d.name,
            icon: ICON_MAP['DOMAIN'],
            entityType: 'DOMAIN' as EntityType,
            pgId: d.id,
            isLeaf: false,
          }))
        )
      }
    } catch {
      message.error('加载失败')
    } finally {
      setLoading(false)
    }
  }, [viewType])

  // Lazy load children
  const onLoadData = useCallback(
    async (node: EventDataNode<TreeNodeData>) => {
      const n = node as unknown as TreeNodeData
      const { entityType, pgId } = n
      let children: TreeNodeData[] = []

      try {
        if (entityType === 'PRODUCT_LINE') {
          const result = await listApplications({ productLineId: pgId, size: 200 })
          children = result.content.map(app => ({
            key: `APPLICATION_${app.id}`,
            title: app.name,
            icon: ICON_MAP['APPLICATION'],
            entityType: 'APPLICATION' as EntityType,
            pgId: app.id,
            isLeaf: false,
          }))
        } else if (entityType === 'APPLICATION') {
          const [featResult, pageResult] = await Promise.all([
            listFeatures({ applicationId: pgId, size: 200 }),
            listPages({ applicationId: pgId, size: 200 }),
          ])
          children = [
            ...featResult.content.map(f => ({
              key: `FEATURE_${f.id}`,
              title: f.name,
              icon: ICON_MAP['FEATURE'],
              entityType: 'FEATURE' as EntityType,
              pgId: f.id,
              isLeaf: true,
            })),
            ...pageResult.content.map(p => ({
              key: `PAGE_${p.id}`,
              title: p.name,
              icon: ICON_MAP['PAGE'],
              entityType: 'PAGE' as EntityType,
              pgId: p.id,
              isLeaf: true,
            })),
          ]
        } else if (entityType === 'DOMAIN') {
          const result = await listServices({ domainId: pgId, size: 200 })
          children = result.content.map(svc => ({
            key: `SERVICE_${svc.id}`,
            title: svc.name,
            icon: ICON_MAP['SERVICE'],
            entityType: 'SERVICE' as EntityType,
            pgId: svc.id,
            isLeaf: true,
          }))
        }
      } catch {
        message.error('加载子节点失败')
      }

      setTreeData(prev => updateTreeData(prev, n.key as string, children))
      setLoadedKeys(prev => [...prev, n.key as string])
    },
    []
  )

  // Initialize on mount
  useState(() => {
    loadRootNodes()
  })

  const handleRightClick = ({ event, node }: { event: React.MouseEvent; node: EventDataNode<TreeNodeData> }) => {
    event.preventDefault()
    setContextMenu({ node: node as unknown as TreeNodeData, x: event.clientX, y: event.clientY })
  }

  const handleSelect = (_: unknown, info: { node: EventDataNode<TreeNodeData> }) => {
    const n = info.node as unknown as TreeNodeData
    const routeType = n.entityType.toLowerCase().replace(/_/g, '_')
    navigate(`/assets/${routeType}/${n.pgId}`)
  }

  const handleDelete = async (node: TreeNodeData) => {
    try {
      await deleteAsset(node.entityType, node.pgId)
      message.success('已删除')
      // Remove node from tree
      setTreeData(prev => removeNodeFromTree(prev, node.key as string))
    } catch {
      message.error('删除失败')
    }
    setContextMenu(null)
  }

  const childConfigs = contextMenu ? CHILD_MAP[contextMenu.node.entityType] ?? [] : []

  const rootEntityType: EntityType = viewType === 'product' ? 'PRODUCT_LINE' : 'DOMAIN'
  const rootLabel = viewType === 'product' ? '新建产品线' : '新建领域'

  return (
    <div style={{ padding: '8px 0', background: 'var(--dam-content-bg)' }}>
      {/* view 标题栏 */}
      <div style={{
        height: 40,
        background: '#EFF6FF',
        borderBottom: '1px solid var(--dam-content-border)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 12px',
        fontSize: 'var(--dam-font-sm)',
        fontWeight: 600,
        color: 'var(--dam-accent)',
        flexShrink: 0,
      }}>
        资产树
      </div>
      {/* Create root node button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 8px 8px',
          borderBottom: '1px solid #f0f0f0',
          marginBottom: 4,
        }}
      >
        <span style={{ fontSize: 12, color: '#8c8c8c', fontWeight: 500 }}>
          {viewType === 'product' ? '产品线' : '领域'}
        </span>
        <div
          title={rootLabel}
          style={{ cursor: 'pointer', color: '#1677ff', fontSize: 16, lineHeight: 1, padding: '0 2px' }}
          onClick={() =>
            setCreateModal({ parentType: rootEntityType, parentId: 0, childType: rootEntityType })
          }
        >
          +
        </div>
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: 16 }}>
          <Spin size="small" />
        </div>
      )}

      <Tree
        showIcon
        blockNode
        treeData={treeData as DataNode[]}
        loadData={onLoadData as (node: EventDataNode<DataNode>) => Promise<void>}
        loadedKeys={loadedKeys}
        onRightClick={handleRightClick as (info: { event: React.MouseEvent; node: EventDataNode<DataNode> }) => void}
        onSelect={handleSelect as (selectedKeys: unknown, info: { node: EventDataNode<DataNode> }) => void}
      />

      {/* Context menu */}
      {contextMenu && (
        <div
          style={{
            position: 'fixed',
            top: contextMenu.y,
            left: contextMenu.x,
            zIndex: 1000,
            background: '#fff',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            borderRadius: 4,
            minWidth: 160,
            padding: '4px 0',
          }}
          onMouseLeave={() => setContextMenu(null)}
        >
          {childConfigs.map(cfg => (
            <div
              key={cfg.entityType}
              style={{ padding: '6px 16px', cursor: 'pointer', fontSize: 14 }}
              onClick={() => {
                setCreateModal({
                  parentType: contextMenu.node.entityType,
                  parentId: contextMenu.node.pgId,
                  childType: cfg.entityType,
                })
                setContextMenu(null)
              }}
            >
              + {cfg.label}
            </div>
          ))}
          {contextMenu.node.entityType === 'SERVICE' && (
            <div
              style={{ padding: '6px 16px', cursor: 'pointer', fontSize: 14 }}
              onClick={() => {
                setSwaggerServiceId(contextMenu.node.pgId)
                setContextMenu(null)
              }}
            >
              导入接口 (Swagger)
            </div>
          )}
          <div style={{ borderTop: '1px solid #f0f0f0', margin: '4px 0' }} />
          <Popconfirm
            title="确认删除？此操作不可撤销。"
            onConfirm={() => handleDelete(contextMenu.node)}
            onCancel={() => setContextMenu(null)}
          >
            <div
              style={{ padding: '6px 16px', cursor: 'pointer', fontSize: 14, color: '#f5222d' }}
            >
              删除
            </div>
          </Popconfirm>
        </div>
      )}

      {/* Quick create modal */}
      {createModal && (
        <QuickCreateModal
          open={true}
          parentType={createModal.parentType}
          parentId={createModal.parentId}
          childType={createModal.childType}
          onClose={() => setCreateModal(null)}
          onCreated={() => {
            if (createModal.parentId === 0) {
              // Root node created – reload the whole tree
              setTreeData([])
              setLoadedKeys([])
              loadRootNodes()
            } else {
              // Child node created – reload parent's children
              const parentKey = `${createModal.parentType}_${createModal.parentId}`
              setLoadedKeys(prev => prev.filter(k => k !== parentKey))
              setTreeData(prev => updateTreeData(prev, parentKey, []))
            }
          }}
        />
      )}

      {/* Swagger import modal */}
      {swaggerServiceId !== null && (
        <SwaggerImportModal
          open={true}
          serviceId={swaggerServiceId}
          onClose={() => setSwaggerServiceId(null)}
          onImported={() => {
            message.success('接口导入成功')
            setSwaggerServiceId(null)
          }}
        />
      )}
    </div>
  )
}

// Helper: recursively update tree node children
function updateTreeData(
  nodes: TreeNodeData[],
  key: string,
  children: TreeNodeData[]
): TreeNodeData[] {
  return nodes.map(node => {
    if (node.key === key) {
      return { ...node, children }
    }
    if (node.children) {
      return {
        ...node,
        children: updateTreeData(node.children as TreeNodeData[], key, children),
      }
    }
    return node
  })
}

function removeNodeFromTree(nodes: TreeNodeData[], key: string): TreeNodeData[] {
  return nodes
    .filter(n => n.key !== key)
    .map(n => ({
      ...n,
      children: n.children ? removeNodeFromTree(n.children as TreeNodeData[], key) : undefined,
    }))
}
