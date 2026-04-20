import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import ChildAssetList from '../../components/ChildAssetList'
import { listFeatureGroups } from '../../api/assets'
import type { Application } from '../../types'

interface Props {
  applicationId: number
  application: Application
}

export default function ApplicationDetail({ applicationId, application }: Props) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: featureGroups = [] } = useQuery({
    queryKey: ['app-feature-groups', applicationId],
    queryFn: () => listFeatureGroups({ applicationId }),
  })

  return (
    <div style={{ padding: '24px' }}>
      {/* 基本信息 */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>{application.name}</h2>
        {application.description && (
          <p style={{ color: '#6b7280', marginTop: 4, marginBottom: 0 }}>{application.description}</p>
        )}
      </div>

      {/* 子功能组列表 */}
      <ChildAssetList
        title="功能组列表"
        items={featureGroups.map(fg => ({
          id: fg.id,
          name: fg.name,
          description: fg.description,
          entityType: 'FEATURE_GROUP',
        }))}
        onNavigate={(id, type) => navigate(`/assets/${type.toLowerCase()}/${id}`)}
        onCreateSuccess={() => queryClient.invalidateQueries({ queryKey: ['app-feature-groups', applicationId] })}
        createType="FEATURE_GROUP"
        parentId={applicationId}
      />
    </div>
  )
}
