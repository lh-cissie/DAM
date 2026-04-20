import { useState } from 'react'
import { Tabs } from 'antd'
import { useQuery } from '@tanstack/react-query'
import DevAssetsZone from './DevAssetsZone'
import CrossFeaturesZone from './CrossFeaturesZone'
import SwaggerImportModal from '../../components/import/SwaggerImportModal'
import { listApis, listDbTables, listRelations, listTechDocsByService } from '../../api/assets'

interface Props {
  serviceId: number
}

export default function ServiceDetailPage({ serviceId }: Props) {
  const [swaggerOpen, setSwaggerOpen] = useState(false)

  const { data: apis } = useQuery({ queryKey: ['apis', serviceId], queryFn: () => listApis({ serviceId }) })
  const { data: tables } = useQuery({ queryKey: ['tables', serviceId], queryFn: () => listDbTables({ serviceId }) })
  const { data: techDocs = [] } = useQuery({ queryKey: ['techDocs', serviceId], queryFn: () => listTechDocsByService(serviceId) })
  const { data: relations = [] } = useQuery({
    queryKey: ['service-feature-relations', serviceId],
    queryFn: () => listRelations({ targetType: 'SERVICE', targetId: serviceId }),
  })
  const featureRelations = relations.filter(r => r.sourceType === 'FEATURE')
  const apiCount = apis?.content?.length ?? 0
  const tableCount = tables?.content?.length ?? 0

  return (
    <div style={{ paddingTop: 16 }}>
      <Tabs
        defaultActiveKey="apis"
        items={[
          {
            key: 'apis',
            label: `接口(${apiCount})`,
            children: <DevAssetsZone serviceId={serviceId} onSwaggerImport={() => setSwaggerOpen(true)} activeSection="apis" />,
          },
          {
            key: 'tables',
            label: `数据表(${tableCount})`,
            children: <DevAssetsZone serviceId={serviceId} onSwaggerImport={() => setSwaggerOpen(true)} activeSection="tables" />,
          },
          {
            key: 'techDocs',
            label: `技术实现(${techDocs.length})`,
            children: <DevAssetsZone serviceId={serviceId} onSwaggerImport={() => setSwaggerOpen(true)} activeSection="techDocs" />,
          },
          {
            key: 'features',
            label: `关联功能(${featureRelations.length})`,
            children: <CrossFeaturesZone serviceId={serviceId} />,
          },
        ]}
      />

      <SwaggerImportModal
        open={swaggerOpen}
        serviceId={serviceId}
        onClose={() => setSwaggerOpen(false)}
        onImported={() => setSwaggerOpen(false)}
      />
    </div>
  )
}

