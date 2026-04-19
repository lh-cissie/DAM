import { useState } from 'react'
import ZoneSection from '../FeatureDetail/ZoneSection'
import DevAssetsZone from './DevAssetsZone'
import CrossFeaturesZone from './CrossFeaturesZone'
import SwaggerImportModal from '../../components/import/SwaggerImportModal'

interface Props {
  serviceId: number
}

export default function ServiceDetailPage({ serviceId }: Props) {
  const [swaggerOpen, setSwaggerOpen] = useState(false)

  return (
    <div style={{ paddingTop: 24 }}>
      <ZoneSection color="green" label="开发资产" sublabel="接口 / 数据表 / 技术实现">
        <DevAssetsZone serviceId={serviceId} onSwaggerImport={() => setSwaggerOpen(true)} />
      </ZoneSection>

      <ZoneSection color="purple" label="关联功能" sublabel="调用此服务的功能列表">
        <CrossFeaturesZone serviceId={serviceId} />
      </ZoneSection>

      <SwaggerImportModal
        open={swaggerOpen}
        serviceId={serviceId}
        onClose={() => setSwaggerOpen(false)}
        onImported={() => setSwaggerOpen(false)}
      />
    </div>
  )
}
