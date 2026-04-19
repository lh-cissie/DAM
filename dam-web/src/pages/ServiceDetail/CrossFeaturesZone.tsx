import { Spin, Tag } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { listRelations, getFeature } from '../../api/assets'
import type { AssetRelation } from '../../types'

const REL_COLORS: Record<string, string> = {
  CALLS: '#1677ff', DEPENDS_ON: '#fa8c16', DESCRIBES: '#52c41a',
}

function FeatureCard({ relation }: { relation: AssetRelation }) {
  const navigate = useNavigate()
  const { data: feature } = useQuery({
    queryKey: ['feature', relation.sourceId],
    queryFn: () => getFeature(relation.sourceId),
  })

  return (
    <div
      onClick={() => feature && navigate(`/assets/FEATURE/${feature.id}`)}
      style={{
        padding: '8px 12px', marginBottom: 6,
        background: '#FAFAFA', border: '1px solid #E5E7EB', borderRadius: 4,
        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}
    >
      <span style={{ fontSize: 13, color: '#374151' }}>{feature?.name ?? `#${relation.sourceId}`}</span>
      <Tag color={REL_COLORS[relation.relationType] ?? 'default'} style={{ margin: 0, fontSize: 10 }}>
        {relation.relationType}
      </Tag>
    </div>
  )
}

interface Props {
  serviceId: number
}

export default function CrossFeaturesZone({ serviceId }: Props) {
  const { data: relations = [], isLoading } = useQuery({
    queryKey: ['service-feature-relations', serviceId],
    queryFn: () => listRelations({ targetType: 'SERVICE', targetId: serviceId }),
  })

  const featureRelations = relations.filter(r => r.sourceType === 'FEATURE')

  const subStyle = {
    fontSize: 12, fontWeight: 600 as const, color: '#6B7280',
    textTransform: 'uppercase' as const, letterSpacing: '0.04em',
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={subStyle}>关联功能</span>
        {featureRelations.length > 0 && (
          <span style={{ fontSize: 11, color: '#3B82F6' }}>({featureRelations.length})</span>
        )}
      </div>
      {isLoading ? (
        <Spin size="small" />
      ) : featureRelations.length === 0 ? (
        <div style={{ fontSize: 12, color: '#9CA3AF' }}>暂无关联功能</div>
      ) : (
        featureRelations.map(rel => <FeatureCard key={rel.id} relation={rel} />)
      )}
    </div>
  )
}
