import { useState, useCallback, useEffect, useRef } from 'react'
import { Tree, Dropdown, message, Popconfirm, Spin, Button, Modal } from 'antd'
import type { DataNode, EventDataNode } from 'antd/es/tree'
import {
  AppstoreOutlined,
  CodeOutlined,
  ApiOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  FolderOutlined,
  CheckSquareOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import {
  listProductLines,
  listApplications,
  listFeatureGroups,
  listFeatures,
  listPages,
  listRequirements,
  listDomains,
  listServices,
  listApis,
  listDbTables,
  deleteProductLine,
  deleteApplication,
  deleteFeatureGroup,
  deleteFeature,
  deletePage,
  deleteRequirement,
  deleteDomain,
  deleteService,
  deleteApi,
  deleteDbTable,
} from '../../api/assets'
import type { EntityType } from '../../types'
import QuickCreateModal from './QuickCreateModal'
import SwaggerImportModal from '../import/SwaggerImportModal'
import DdlImportModal from '../import/DdlImportModal'

interface TreeNodeData extends DataNode {
  entityType: EntityType
  pgId: number
  isLeaf?: boolean
}

const ICON_MAP: Partial<Record<EntityType, React.ReactNode>> = {
  PRODUCT_LINE: <AppstoreOutlined style={{ color: '#1677ff' }} />,
  APPLICATION: <AppstoreOutlined style={{ color: '#52c41a' }} />,
  FEATURE_GROUP: <FolderOutlined style={{ color: '#a855f7' }} />,
  FEATURE: <FolderOutlined style={{ color: '#faad14' }} />,
  PAGE: <FileTextOutlined style={{ color: '#722ed1' }} />,
  REQUIREMENT: <FileTextOutlined style={{ color: '#13c2c2' }} />,
  DOMAIN: <CodeOutlined style={{ color: '#1677ff' }} />,
  SERVICE: <ApiOutlined style={{ color: '#52c41a' }} />,
  API: <ApiOutlined style={{ color: '#fa8c16' }} />,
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
    { entityType: 'FEATURE_GROUP', label: '新建功能组' },
    { entityType: 'PAGE', label: '新建页面' },
  ],
  FEATURE_GROUP: [{ entityType: 'FEATURE', label: '新建特性' }],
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
    case 'FEATURE_GROUP': return deleteFeatureGroup(id)
    case 'FEATURE': return deleteFeature(id)
    case 'PAGE': return deletePage(id)
    case 'REQUIREMENT': return deleteRequirement(id)
    case 'DOMAIN': return deleteDomain(id)
    case 'SERVICE': return deleteService(id)
    case 'API': return deleteApi(id)
    case 'DB_TABLE': return deleteDbTable(id)
    default: throw new Error(`Delete not supported for ${entityType}`)
  }
}

interface Props {
  viewType: 'product' | 'dev'
  children?: React.ReactNode
}

export default function AssetTree({ viewType, children }: Props) {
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
  const [ddlServiceId, setDdlServiceId] = useState<number | null>(null)
  const [treeWidth, setTreeWidth] = useState(260)
  const [batchMode, setBatchMode] = useState(false)
  const [checkedKeys, setCheckedKeys] = useState<string[]>([])
  const resizeRef = useRef<HTMLDivElement>(null)
  const treeWidthRef = useRef(treeWidth)
  const loadingKeysRef = useRef(new Set<string>())
  treeWidthRef.current = treeWidth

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
      const key = n.key as string
      // Guard against concurrent or duplicate loads
      if (loadingKeysRef.current.has(key)) return
      loadingKeysRef.current.add(key)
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
          const [groupResult, pageResult] = await Promise.all([
            listFeatureGroups({ applicationId: pgId }),
            listPages({ applicationId: pgId, size: 200 }),
          ])
          children = [
            ...groupResult.map(g => ({
              key: `FEATURE_GROUP_${g.id}`,
              title: g.name,
              icon: ICON_MAP['FEATURE_GROUP'],
              entityType: 'FEATURE_GROUP' as EntityType,
              pgId: g.id,
              isLeaf: false,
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
        } else if (entityType === 'FEATURE_GROUP') {
          const result = await listFeatures({ featureGroupId: pgId, size: 200 })
          children = result.content.map(f => ({
            key: `FEATURE_${f.id}`,
            title: f.name,
            icon: ICON_MAP['FEATURE'],
            entityType: 'FEATURE' as EntityType,
            pgId: f.id,
            isLeaf: false,
          }))
        } else if (entityType === 'FEATURE') {
          const result = await listRequirements({ featureId: pgId, size: 200 })
          children = result.content.map(r => ({
            key: `REQUIREMENT_${r.id}`,
            title: r.title,
            icon: ICON_MAP['REQUIREMENT'],
            entityType: 'REQUIREMENT' as EntityType,
            pgId: r.id,
            isLeaf: true,
          }))
        } else if (entityType === 'DOMAIN') {
          const result = await listServices({ domainId: pgId, size: 200 })
          children = result.content.map(svc => ({
            key: `SERVICE_${svc.id}`,
            title: svc.name,
            icon: ICON_MAP['SERVICE'],
            entityType: 'SERVICE' as EntityType,
            pgId: svc.id,
            isLeaf: false,
          }))
        } else if (entityType === 'SERVICE') {
          const [apiResult, tableResult] = await Promise.all([
            listApis({ serviceId: pgId, size: 200 }),
            listDbTables({ serviceId: pgId, size: 200 }),
          ])
          children = [
            ...apiResult.content.map(a => ({
              key: `API_${a.id}`,
              title: `${a.httpMethod} ${a.path}`,
              icon: ICON_MAP['API'],
              entityType: 'API' as EntityType,
              pgId: a.id,
              isLeaf: true,
            })),
            ...tableResult.content.map(t => ({
              key: `DB_TABLE_${t.id}`,
              title: t.name,
              icon: ICON_MAP['DB_TABLE'],
              entityType: 'DB_TABLE' as EntityType,
              pgId: t.id,
              isLeaf: true,
            })),
          ]
        }
      } catch {
        message.error('加载子节点失败')
      }

      setTreeData(prev => updateTreeData(prev, n.key as string, children))
      // loadedKeys is managed via the Tree's onLoad callback
    },
    []
  )

  // Initialize on mount
  useEffect(() => {
    loadRootNodes()
  }, [loadRootNodes])

  // Handle resize — delta-based, avoids stale coordinate bugs
  useEffect(() => {
    const divider = resizeRef.current
    if (!divider) return

    const handleMouseDown = (e: MouseEvent) => {
      e.preventDefault()
      const startX = e.clientX
      const startWidth = treeWidthRef.current

      const handleMouseMove = (ev: MouseEvent) => {
        const newWidth = startWidth + (ev.clientX - startX)
        setTreeWidth(Math.max(160, Math.min(600, newWidth)))
      }

      const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
      }

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    }

    divider.addEventListener('mousedown', handleMouseDown)
    return () => divider.removeEventListener('mousedown', handleMouseDown)
  }, [])

  const handleRightClick = ({ event, node }: { event: React.MouseEvent; node: EventDataNode<TreeNodeData> }) => {
    event.preventDefault()
    setContextMenu({ node: node as unknown as TreeNodeData, x: event.clientX, y: event.clientY })
  }

  const handleSelect = (_: unknown, info: { node: EventDataNode<TreeNodeData> }) => {
    const n = info.node as unknown as TreeNodeData
    // FEATURE_GROUP has no dedicated detail page — skip navigation
    if (n.entityType === 'FEATURE_GROUP') return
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
    <div style={{ display: 'flex', height: '100%' }}>
      {/* Tree Panel */}
      <div style={{ width: treeWidth, display: 'flex', flexDirection: 'column', background: 'var(--dam-content-bg)' }}>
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
            paddingLeft: 12,
            paddingRight: 12,
          }}
        >
          <span style={{ fontSize: 12, color: '#8c8c8c', fontWeight: 500 }}>
            {viewType === 'product' ? '产品线' : '领域'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Button
              type="text" size="small" title="批量操作"
              icon={<CheckSquareOutlined style={{ color: batchMode ? '#3B82F6' : undefined }} />}
              onClick={() => { setBatchMode(b => !b); setCheckedKeys([]) }}
            />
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
        </div>

        {loading && (
          <div style={{ textAlign: 'center', padding: 16 }}>
            <Spin size="small" />
          </div>
        )}

        <div style={{ padding: '8px 0', flex: 1, overflow: 'auto', overflowX: 'auto' }}>
          <Tree
            showIcon
            blockNode
            checkable={batchMode}
            checkedKeys={checkedKeys}
            onCheck={(keys) => setCheckedKeys(keys as string[])}
            treeData={treeData as DataNode[]}
            loadData={onLoadData as (node: EventDataNode<DataNode>) => Promise<void>}
            loadedKeys={loadedKeys}
            onLoad={(keys) => setLoadedKeys(keys as string[])}
            onRightClick={batchMode ? undefined : (handleRightClick as (info: { event: React.MouseEvent; node: EventDataNode<DataNode> }) => void)}
            onSelect={batchMode ? undefined : (handleSelect as (selectedKeys: unknown, info: { node: EventDataNode<DataNode> }) => void)}
            style={{
              fontSize: 14,
            }}
            className="dam-asset-tree"
          />
          {/* Batch mode float bar */}
          {batchMode && (
            <div style={{
              position: 'sticky', bottom: 0,
              background: '#fff', border: '1px solid #e5e7eb',
              borderRadius: 8, padding: '8px 12px',
              boxShadow: '0 -2px 8px rgba(0,0,0,0.1)',
              display: 'flex', gap: 8, alignItems: 'center',
            }}>
              <span style={{ fontSize: 12, flex: 1 }}>已选 {checkedKeys.length} 项</span>
              <Button danger size="small" disabled={checkedKeys.length === 0} onClick={() => {
                Modal.confirm({
                  title: `确认删除选中的 ${checkedKeys.length} 项资产？`,
                  content: '此操作不可撤销。',
                  okText: '确认删除', okButtonProps: { danger: true }, cancelText: '取消',
                  onOk: async () => {
                    const nodes = checkedKeys.map(key => {
                      const parts = key.split('_')
                      const id = parseInt(parts[parts.length - 1], 10)
                      const entityType = parts.slice(0, -1).join('_') as EntityType
                      return { entityType, id }
                    })
                    await Promise.all(nodes.map(n => deleteAsset(n.entityType, n.id)))
                    setBatchMode(false)
                    setCheckedKeys([])
                    setTreeData([])
                    setLoadedKeys([])
                    loadRootNodes()
                    message.success(`已删除 ${nodes.length} 项`)
                  },
                })
              }}>删除选中</Button>
              <Button size="small" onClick={() => { setBatchMode(false); setCheckedKeys([]) }}>取消</Button>
            </div>
          )}
        </div>
      </div>

      {/* Resize Divider */}
      <div
        ref={resizeRef}
        style={{
          width: 8,
          background: 'transparent',
          cursor: 'col-resize',
          transition: 'background-color 0.2s ease',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(59, 130, 246, 0.3)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        <div style={{
          width: 4,
          height: 40,
          background: 'rgba(59, 130, 246, 0.5)',
          borderRadius: 2,
        }} />
      </div>

      {/* Content Area */}
      <div style={{ flex: 1, overflow: 'auto', background: 'var(--dam-content-bg)' }}>
        {children}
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
              <>
                <div
                  style={{ padding: '6px 16px', cursor: 'pointer', fontSize: 14 }}
                  onClick={() => {
                    setSwaggerServiceId(contextMenu.node.pgId)
                    setContextMenu(null)
                  }}
                >
                  导入接口 (Swagger)
                </div>
                <div
                  style={{ padding: '6px 16px', cursor: 'pointer', fontSize: 14 }}
                  onClick={() => {
                    setDdlServiceId(contextMenu.node.pgId)
                    setContextMenu(null)
                  }}
                >
                  导入数据表 (DDL)
                </div>
              </>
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

        {/* DDL import modal */}
        {ddlServiceId !== null && (
          <DdlImportModal
            open={true}
            serviceId={ddlServiceId}
            onClose={() => setDdlServiceId(null)}
            onImported={() => {
              message.success('数据表导入成功')
              setDdlServiceId(null)
            }}
          />
        )}
      </div>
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

// 全局树样式
const treeStyles = `
.dam-asset-tree .ant-tree-list-holder-inner {
  padding: 4px 0 !important;
}

.dam-asset-tree .ant-tree-treenode {
  padding: 6px 0 !important;
  margin: 0 !important;
  line-height: 1.6;
}

.dam-asset-tree .ant-tree-node-content-wrapper {
  height: auto !important;
  padding: 4px 6px !important;
  border-radius: 4px;
  transition: background-color 0.2s ease;
}

.dam-asset-tree .ant-tree-node-content-wrapper:hover {
  background-color: rgba(59, 130, 246, 0.08) !important;
}

.dam-asset-tree .ant-tree-node-content-wrapper.ant-tree-node-selected {
  background-color: rgba(59, 130, 246, 0.12) !important;
}

.dam-asset-tree .ant-tree-title {
  word-break: break-word;
  white-space: normal;
  max-width: 100%;
}
`

// 插入样式
if (!document.getElementById('dam-asset-tree-styles')) {
  const style = document.createElement('style')
  style.id = 'dam-asset-tree-styles'
  style.innerHTML = treeStyles
  document.head.appendChild(style)
}
