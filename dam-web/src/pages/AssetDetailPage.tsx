import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { Tabs, Spin, Result, Breadcrumb, Button } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { ENTITY_COLORS } from '../constants/entityColors'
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
import { useAncestors } from '../hooks/useAncestors'
import FeatureDetailPage from './FeatureDetail'
import ServiceDetailPage from './ServiceDetail'
import DomainDetail from './DomainDetail'
import ApplicationDetail from './ApplicationDetail'
import ApiDetail from './ApiDetail'
import type { Feature, Domain, Application } from '../types'
import type { ApiAsset } from '../types'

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
  type R = Promise<{ name?: string; title?: string; [key: string]: unknown }>
  switch (entityType) {
    case 'PRODUCT_LINE': return getProductLine(id) as unknown as R
    case 'APPLICATION': return getApplication(id) as unknown as R
    case 'FEATURE': return getFeature(id) as unknown as R
    case 'PAGE': return getPage(id) as unknown as R
    case 'REQUIREMENT': return getRequirement(id) as unknown as R
    case 'DOMAIN': return getDomain(id) as unknown as R
    case 'SERVICE': return getService(id) as unknown as R
    case 'API': return getApi(id) as unknown as R
    case 'DB_TABLE': return getDbTable(id) as unknown as R
    case 'TECH_DOC': return getTechDoc(id) as unknown as R
    case 'CODE_PATH': return getCodePath(id) as unknown as R
    default: throw new Error(`Unknown entity type: ${entityType}`)
  }
}

export default function AssetDetailPage() {
  const { entityType: rawType, id: rawId } = useParams<{ entityType: string; id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const entityType = routeTypeToEntityType(rawType ?? '')
  const id = parseInt(rawId ?? '0', 10)

  // ?from=service:10 or ?from=feature:5
  const fromParam = searchParams.get('from')
  const fromMatch = fromParam?.match(/^(service|feature):(\d+)$/)
  const fromType = fromMatch ? (fromMatch[1] === 'service' ? 'SERVICE' : 'FEATURE') : null
  const fromId = fromMatch ? parseInt(fromMatch[2], 10) : null

  const { data, isLoading, isError } = useQuery({
    queryKey: ['asset', entityType, id],
    queryFn: () => fetchAsset(entityType, id),
    enabled: !!entityType && !!id,
  })

  const { data: ancestors } = useAncestors(entityType, id)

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
  const entityColor = ENTITY_COLORS[entityType] ?? '#3B82F6'

  return (
    <div style={{ height: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
      {/* Breadcrumb */}
      {ancestors && ancestors.length > 1 && (
        <div style={{
          padding: '8px 24px',
          background: 'var(--dam-content-bg)',
          borderBottom: '1px solid var(--dam-content-border)',
          flexShrink: 0,
        }}>
          <Breadcrumb
            items={ancestors.map((item, idx) => {
              const isLast = idx === ancestors.length - 1
              return {
                title: isLast
                  ? <span style={{ color: '#1d2939', fontWeight: 500 }}>{item.name}</span>
                  : <Link to={`/assets/${item.routeType}/${item.id}`} style={{ color: '#3B82F6' }}>{item.name}</Link>,
              }
            })}
          />
        </div>
      )}

      {/* Header Band */}
      <div style={{
        height: 64,
        background: `linear-gradient(135deg, ${entityColor}22 0%, #0F172A 100%)`,
        borderBottom: '1px solid #334155',
        display: 'flex',
        alignItems: 'center',
        padding: '0 24px',
        gap: 12,
        flexShrink: 0,
      }}>
        <span style={{
          background: entityColor,
          color: '#fff',
          fontSize: 11,
          fontWeight: 600,
          padding: '2px 8px',
          borderRadius: 4,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
        }}>
          {entityType.replace(/_/g, ' ')}
        </span>
        <span style={{ color: '#F1F5F9', fontWeight: 700, fontSize: 18, flex: 1 }}>
          {title}
        </span>
        <span style={{ color: '#64748B', fontSize: 12 }}>
          #{id}
        </span>
        {fromType && fromId && (
          <Button
            size="small"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(`/assets/${fromType.toLowerCase()}/${fromId}`)}
            style={{ marginLeft: 8, fontSize: 12 }}
          >
            返回
          </Button>
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: '0 24px', overflow: 'auto' }}>
        {entityType === 'FEATURE' ? (
          <FeatureDetailPage featureId={id} feature={data as Partial<Feature>} />
        ) : entityType === 'SERVICE' ? (
          <ServiceDetailPage serviceId={id} />
        ) : entityType === 'DOMAIN' ? (
          <DomainDetail domainId={id} domain={data as unknown as Domain} />
        ) : entityType === 'APPLICATION' ? (
          <ApplicationDetail applicationId={id} application={data as unknown as Application} />
        ) : entityType === 'API' ? (
          <ApiDetail apiId={id} api={data as unknown as ApiAsset} />
        ) : (
          <Tabs
            defaultActiveKey="detail"
            style={{ height: '100%' }}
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
            ]}
          />
        )}
      </div>
    </div>
  )
}
