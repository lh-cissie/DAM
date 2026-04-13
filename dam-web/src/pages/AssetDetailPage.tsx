import { useParams } from 'react-router-dom'
import { Tabs, Spin, Result } from 'antd'
import { useQuery } from '@tanstack/react-query'
import type { EntityType } from '../types'
import {
  getProductLine,
  getApplication,
  getFeature,
  getPage,
  getRequirement,
  getDomain,
  getService,
  getApi,
  getDbTable,
  getTechDoc,
  getCodePath,
} from '../api/assets'
import DetailTab from '../components/detail/DetailTab'
import RelationGraphTab from '../components/detail/RelationGraphTab'
import SkillExportTab from '../components/detail/SkillExportTab'

function routeTypeToEntityType(raw: string): EntityType {
  const map: Record<string, EntityType> = {
    product_line: 'PRODUCT_LINE',
    application: 'APPLICATION',
    feature: 'FEATURE',
    page: 'PAGE',
    requirement: 'REQUIREMENT',
    domain: 'DOMAIN',
    service: 'SERVICE',
    api: 'API',
    db_table: 'DB_TABLE',
    tech_doc: 'TECH_DOC',
    code_path: 'CODE_PATH',
  }
  return map[raw.toLowerCase()] ?? (raw.toUpperCase() as EntityType)
}

async function fetchAsset(entityType: EntityType, id: number): Promise<{ name?: string; title?: string; [key: string]: unknown }> {
  switch (entityType) {
    case 'PRODUCT_LINE': return getProductLine(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'APPLICATION': return getApplication(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'FEATURE': return getFeature(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'PAGE': return getPage(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'REQUIREMENT': return getRequirement(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'DOMAIN': return getDomain(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'SERVICE': return getService(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'API': return getApi(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'DB_TABLE': return getDbTable(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'TECH_DOC': return getTechDoc(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    case 'CODE_PATH': return getCodePath(id) as Promise<{ name?: string; title?: string; [key: string]: unknown }>
    default: throw new Error(`Unknown entity type: ${entityType}`)
  }
}

export default function AssetDetailPage() {
  const { entityType: rawType, id: rawId } = useParams<{ entityType: string; id: string }>()

  const entityType = routeTypeToEntityType(rawType ?? '')
  const id = parseInt(rawId ?? '0', 10)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['asset', entityType, id],
    queryFn: () => fetchAsset(entityType, id),
    enabled: !!entityType && !!id,
  })

  if (isLoading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    )
  }

  if (isError || !data) {
    return <Result status="404" title="资产不存在" />
  }

  const title = (data.name as string) || (data.title as string) || `${entityType} #${id}`

  return (
    <div style={{ padding: '16px 24px', height: '100%', overflow: 'auto' }}>
      <h2 style={{ marginBottom: 16 }}>{title}</h2>
      <Tabs
        defaultActiveKey="detail"
        items={[
          {
            key: 'detail',
            label: '详情',
            children: <DetailTab entityType={entityType} id={id} data={data} />,
          },
          {
            key: 'graph',
            label: '关系图',
            children: <RelationGraphTab entityType={entityType} id={id} />,
          },
          {
            key: 'skill',
            label: 'Skill 导出',
            children: <SkillExportTab entityType={entityType} id={id} featureName={title} />,
          },
        ]}
      />
    </div>
  )
}
