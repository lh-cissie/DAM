import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import ChildAssetList from '../../components/ChildAssetList'
import { listServicesByDomain } from '../../api/assets'
import type { Domain } from '../../types'

interface Props {
  domainId: number
  domain: Domain
}

export default function DomainDetail({ domainId, domain }: Props) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: services = [] } = useQuery({
    queryKey: ['domain-services', domainId],
    queryFn: () => listServicesByDomain(domainId),
  })

  return (
    <div style={{ padding: '24px' }}>
      {/* 基本信息 */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>{domain.name}</h2>
        {domain.description && (
          <p style={{ color: '#6b7280', marginTop: 4, marginBottom: 0 }}>{domain.description}</p>
        )}
      </div>

      {/* 子服务列表 */}
      <ChildAssetList
        title="服务列表"
        items={services.map(s => ({
          id: s.id,
          name: s.name,
          description: s.description,
          entityType: 'SERVICE',
        }))}
        onNavigate={(id, type) => navigate(`/assets/${type.toLowerCase()}/${id}`)}
        onCreateSuccess={() => queryClient.invalidateQueries({ queryKey: ['domain-services', domainId] })}
        createType="SERVICE"
        parentId={domainId}
      />
    </div>
  )
}
