import { useState, useRef, useCallback } from 'react'
import { AutoComplete, Input } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { search } from '../../api/assets'
import type { EntityType } from '../../types'

interface SearchResult {
  entityType: EntityType
  id: number
  name: string
}

const ENTITY_LABELS: Record<EntityType, string> = {
  PRODUCT_LINE: '产品线',
  APPLICATION: '应用',
  FEATURE_GROUP: '功能分组',
  FEATURE: '特性',
  PAGE: '页面',
  REQUIREMENT: '需求',
  DOCUMENT: '产品文档',
  DOMAIN: '领域',
  SERVICE: '服务',
  API: '接口',
  DB_TABLE: '数据表',
  TECH_DOC: '技术文档',
  CODE_PATH: '代码路径',
}

function entityTypeToRoute(t: EntityType): string {
  return t.toLowerCase().replace(/_/g, '_')
}

export default function GlobalSearchBar() {
  const navigate = useNavigate()
  const [options, setOptions] = useState<{ label: React.ReactNode; value: string; key: string }[]>([])
  const [value, setValue] = useState('')
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSearch = useCallback((text: string) => {
    setValue(text)
    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    if (!text.trim()) {
      setOptions([])
      return
    }
    debounceTimer.current = setTimeout(async () => {
      try {
        const { results } = await search(text)
        // Group by entityType
        const grouped: Record<string, SearchResult[]> = {}
        for (const r of results) {
          if (!grouped[r.entityType]) grouped[r.entityType] = []
          grouped[r.entityType].push(r)
        }
        const opts = Object.entries(grouped).flatMap(([type, items]) => [
          {
            key: `group_${type}`,
            value: `group_${type}`,
            label: (
              <span style={{ color: '#8c8c8c', fontSize: 12 }}>
                {ENTITY_LABELS[type as EntityType] ?? type}
              </span>
            ),
            disabled: true,
          } as { label: React.ReactNode; value: string; key: string; disabled?: boolean },
          ...items.map(item => ({
            key: `${item.entityType}_${item.id}`,
            value: `${item.entityType}_${item.id}`,
            label: <span>{item.name}</span>,
          })),
        ])
        setOptions(opts)
      } catch {
        setOptions([])
      }
    }, 300)
  }, [])

  const handleSelect = (val: string) => {
    const parts = val.split('_')
    // entityType may be multi-part like PRODUCT_LINE
    // last part is always the id
    const id = parts[parts.length - 1]
    const type = parts.slice(0, parts.length - 1).join('_')
    if (id && type) {
      navigate(`/assets/${entityTypeToRoute(type as EntityType)}/${id}`)
      setValue('')
      setOptions([])
    }
  }

  return (
    <AutoComplete
      style={{ flex: 1, maxWidth: 400 }}
      options={options}
      value={value}
      onSearch={handleSearch}
      onSelect={handleSelect}
      onChange={setValue}
      dropdownStyle={{
        background: 'var(--dam-shell-surface)',
        border: '1px solid var(--dam-shell-border)',
      }}
    >
      <Input
        prefix={<SearchOutlined style={{ color: 'var(--dam-shell-text-dim)' }} />}
        placeholder="全局搜索资产..."
        allowClear
        style={{
          background: 'var(--dam-shell-surface)',
          borderColor: 'var(--dam-shell-border)',
          color: 'var(--dam-shell-text)',
        }}
      />
    </AutoComplete>
  )
}
