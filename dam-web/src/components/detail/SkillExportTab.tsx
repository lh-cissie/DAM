import { useState } from 'react'
import { Button, Checkbox, Collapse, Spin, message, Tag } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import {
  listRelations,
  getRequirement,
  getPage,
  getApi,
  getService,
  getDbTable,
  getTechDoc,
  getCodePath,
} from '../../api/assets'
import { skillApi, downloadBlob } from '../../api/skill'
import type { EntityType } from '../../types'

// ─── 异步加载单个资产名称 ────────────────────────────────────────
async function fetchEntityLabel(entityType: EntityType, id: number): Promise<string> {
  try {
    switch (entityType) {
      case 'REQUIREMENT': {
        const d = await getRequirement(id)
        return d.title || `#${id}`
      }
      case 'PAGE': {
        const d = await getPage(id) as { name?: string }
        return d.name || `#${id}`
      }
      case 'API': {
        const d = await getApi(id)
        return `${d.httpMethod ?? ''} ${d.path ?? ''}`.trim() || `#${id}`
      }
      case 'SERVICE': {
        const d = await getService(id) as { name?: string }
        return d.name || `#${id}`
      }
      case 'DB_TABLE': {
        const d = await getDbTable(id) as { name?: string }
        return d.name || `#${id}`
      }
      case 'TECH_DOC': {
        const d = await getTechDoc(id)
        return d.title || `#${id}`
      }
      case 'CODE_PATH': {
        const d = await getCodePath(id) as { filePath?: string; repoName?: string }
        return d.repoName ? `${d.repoName}/${d.filePath ?? ''}` : (d.filePath ?? `#${id}`)
      }
      default:
        return `#${id}`
    }
  } catch {
    return `#${id}`
  }
}

// ─── 每个条目异步显示名称 ───────────────────────────────────────
function ItemLabel({ entityType, id }: { entityType: EntityType; id: number }) {
  const { data: label } = useQuery({
    queryKey: ['entity-label', entityType, id],
    queryFn: () => fetchEntityLabel(entityType, id),
    staleTime: 60_000,
  })
  return <span style={{ fontSize: 13 }}>{label ?? `#${id}`}</span>
}

// ─── 层级配置 ────────────────────────────────────────────────────
const LAYER_CONFIG: Partial<Record<EntityType, { level: number; name: string }>> = {
  REQUIREMENT: { level: 1, name: '需求' },
  API:         { level: 2, name: '接口' },
  SERVICE:     { level: 3, name: '服务' },
  DB_TABLE:    { level: 4, name: '数据表' },
  TECH_DOC:    { level: 5, name: '技术文档' },
  CODE_PATH:   { level: 6, name: '代码路径' },
}

// ─── Props ───────────────────────────────────────────────────────
interface Props {
  entityType: EntityType
  id: number
  featureName?: string
}

export default function SkillExportTab({ entityType, id, featureName }: Props) {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set())
  const [generating, setGenerating] = useState(false)

  const isSupported = entityType === 'FEATURE'

  // 从 PostgreSQL relations 表获取（和 DetailTab 同源）
  const { data: relations = [], isLoading, isError } = useQuery({
    queryKey: ['skill-relations', entityType, id],
    queryFn: () => listRelations({ sourceType: 'FEATURE', sourceId: id }),
    enabled: isSupported,
  })

  const toggleItem = (itemId: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      if (next.has(itemId)) next.delete(itemId)
      else next.add(itemId)
      return next
    })
  }

  const toggleAll = (itemIds: string[], checked: boolean) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      for (const id of itemIds) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  if (!isSupported) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#8c8c8c' }}>
        <p>Skill 导出仅支持 Feature 类型资产</p>
        <p style={{ fontSize: 12, marginTop: 8 }}>其他类型资产无法导出 Skill 文件</p>
      </div>
    )
  }

  if (isLoading) {
    return <div style={{ padding: 48, textAlign: 'center' }}><Spin /></div>
  }

  if (isError) {
    return <div style={{ padding: 24, color: '#f5222d' }}>加载关联数据失败</div>
  }

  // 按 targetType 分组，按 level 排序
  const groupMap = new Map<EntityType, typeof relations>()
  for (const rel of relations) {
    if (!LAYER_CONFIG[rel.targetType]) continue
    if (!groupMap.has(rel.targetType)) groupMap.set(rel.targetType, [])
    groupMap.get(rel.targetType)!.push(rel)
  }

  const layers = [...groupMap.entries()]
    .sort((a, b) => (LAYER_CONFIG[a[0]]!.level) - (LAYER_CONFIG[b[0]]!.level))
    .map(([type, rels]) => ({
      ...LAYER_CONFIG[type]!,
      entityType: type,
      itemIds: rels.map(r => `${r.targetType}:${r.targetId}`),
      rels,
    }))

  const extractNumericIds = (targetEntityType: string): number[] => {
    const result: number[] = []
    for (const id of checkedIds) {
      const [type, numStr] = id.split(':')
      if (type === targetEntityType) {
        const num = parseInt(numStr, 10)
        if (!isNaN(num)) result.push(num)
      }
    }
    return result
  }

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      const resp = await skillApi.generate(id, {
        includedApiIds: extractNumericIds('API'),
        includedTableIds: extractNumericIds('DB_TABLE'),
        includedServiceIds: extractNumericIds('SERVICE'),
      })
      const name = featureName || `feature-${id}`
      downloadBlob(resp.data as Blob, `${name}-skill.md`)
      message.success('Skill 文件已生成')
    } catch {
      message.error('生成 Skill 文件失败')
    } finally {
      setGenerating(false)
    }
  }

  if (layers.length === 0) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#8c8c8c' }}>
        <p>暂无可导出的 Skill 数据</p>
        <p style={{ fontSize: 12, marginTop: 8 }}>该特性尚未关联接口、服务等资产</p>
      </div>
    )
  }

  const collapseItems = layers.map(layer => ({
    key: String(layer.level),
    label: (
      <span>
        <Tag color="blue">Layer {layer.level}</Tag>
        {layer.name}
        <span style={{ marginLeft: 8, color: '#8c8c8c', fontSize: 12 }}>
          ({layer.itemIds.filter(i => checkedIds.has(i)).length}/{layer.itemIds.length})
        </span>
      </span>
    ),
    children: (
      <div>
        <div style={{ marginBottom: 8 }}>
          <Checkbox
            checked={layer.itemIds.every(i => checkedIds.has(i))}
            indeterminate={
              layer.itemIds.some(i => checkedIds.has(i)) &&
              !layer.itemIds.every(i => checkedIds.has(i))
            }
            onChange={e => toggleAll(layer.itemIds, e.target.checked)}
          >
            全选本层
          </Checkbox>
        </div>
        {layer.rels.map(rel => {
          const itemId = `${rel.targetType}:${rel.targetId}`
          return (
            <div key={itemId} style={{ display: 'flex', alignItems: 'center', padding: '3px 0' }}>
              <Checkbox
                checked={checkedIds.has(itemId)}
                onChange={() => toggleItem(itemId)}
              />
              <Tag color="default" style={{ marginLeft: 8, fontSize: 11 }}>
                {rel.relationType}
              </Tag>
              <ItemLabel entityType={rel.targetType} id={rel.targetId} />
            </div>
          )
        })}
      </div>
    ),
  }))

  return (
    <div style={{ padding: '16px 0' }}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 600 }}>
          Skill 数据清单
          <span style={{ marginLeft: 8, color: '#8c8c8c', fontWeight: 400, fontSize: 13 }}>
            已选 {checkedIds.size} 项
          </span>
        </span>
        <Button
          type="primary"
          icon={<DownloadOutlined />}
          disabled={checkedIds.size === 0}
          loading={generating}
          onClick={handleGenerate}
        >
          生成 Skill 文件
        </Button>
      </div>

      <Collapse items={collapseItems} defaultActiveKey={layers.map(l => String(l.level))} />
    </div>
  )
}
