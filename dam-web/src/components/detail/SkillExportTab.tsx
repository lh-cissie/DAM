import { useState } from 'react'
import { Button, Checkbox, Collapse, Spin, message, Tooltip, Tag } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import http from '../../api/http'
import { skillApi, downloadBlob } from '../../api/skill'
import type { EntityType } from '../../types'

interface SkillItem {
  id: string
  label: string
  entityType: EntityType
  selected?: boolean
  children?: SkillItem[]
}

interface SkillCollectResult {
  layers: Array<{
    level: number
    name: string
    items: Array<{
      id: string
      label: string
      entityType: EntityType
    }>
  }>
}

interface Props {
  entityType: EntityType
  id: number
  featureName?: string
}

export default function SkillExportTab({ entityType, id, featureName }: Props) {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set())
  const [generating, setGenerating] = useState(false)

  // 仅 FEATURE 类型支持 Skill 导出
  const isSupported = entityType === 'FEATURE'

  const { data, isLoading, isError } = useQuery({
    queryKey: ['skill-collect', entityType, id],
    queryFn: () =>
      http
        .post<SkillCollectResult>('/api/v1/skill-data/collect', {
          nodes: [{ entityType, id }],
        })
        .then(r => r.data),
    enabled: isSupported,
  })

  const toggleItem = (itemId: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      if (next.has(itemId)) {
        next.delete(itemId)
      } else {
        next.add(itemId)
      }
      return next
    })
  }

  const toggleAll = (items: SkillItem[], checked: boolean) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      for (const item of items) {
        if (checked) {
          next.add(item.id)
        } else {
          next.delete(item.id)
        }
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
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin />
      </div>
    )
  }

  if (isError || !data) {
    return <div style={{ padding: 24, color: '#f5222d' }}>加载 Skill 数据失败</div>
  }

  // 从 item.id 中提取特定类型的数字 ID
  // item.id 格式预期: "{ENTITY_TYPE}:{numericId}" 或直接数字字符串
  const extractNumericIds = (targetEntityType: string): number[] => {
    if (!data) return []
    const result: number[] = []
    for (const layer of data.layers) {
      for (const item of layer.items) {
        if (!checkedIds.has(item.id)) continue
        if (item.entityType === targetEntityType) {
          // 尝试从 id 中解析数字：支持 "API:123" 或 "123"
          const parts = item.id.split(':')
          const numStr = parts[parts.length - 1]
          const num = parseInt(numStr, 10)
          if (!isNaN(num)) result.push(num)
        }
      }
    }
    return result
  }

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      const resp = await skillApi.generate(id, {
        apiIds: extractNumericIds('API'),
        tableIds: extractNumericIds('DB_TABLE'),
        serviceIds: extractNumericIds('SERVICE'),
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

  const collapseItems = data.layers.map(layer => ({
    key: String(layer.level),
    label: (
      <span>
        <Tag color="blue">Layer {layer.level}</Tag>
        {layer.name}
        <span style={{ marginLeft: 8, color: '#8c8c8c', fontSize: 12 }}>
          ({layer.items.filter(i => checkedIds.has(i.id)).length}/{layer.items.length})
        </span>
      </span>
    ),
    children: (
      <div>
        <div style={{ marginBottom: 8 }}>
          <Checkbox
            checked={layer.items.every(i => checkedIds.has(i.id))}
            indeterminate={
              layer.items.some(i => checkedIds.has(i.id)) &&
              !layer.items.every(i => checkedIds.has(i.id))
            }
            onChange={e => toggleAll(layer.items as SkillItem[], e.target.checked)}
          >
            全选本层
          </Checkbox>
        </div>
        {layer.items.map(item => (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', padding: '3px 0' }}>
            <Checkbox
              checked={checkedIds.has(item.id)}
              onChange={() => toggleItem(item.id)}
            />
            <Tag color="default" style={{ marginLeft: 8, fontSize: 11 }}>
              {item.entityType}
            </Tag>
            <span style={{ fontSize: 13, marginLeft: 4 }}>{item.label}</span>
          </div>
        ))}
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

      <Collapse items={collapseItems} defaultActiveKey={data.layers.map(l => String(l.level))} />
    </div>
  )
}
