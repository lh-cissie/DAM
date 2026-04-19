import type { Feature } from '../../types'
import ZoneSection from './ZoneSection'
import ProductZone from './ProductZone'
import CrossZone from './CrossZone'
import DevZone from './DevZone'

interface Props {
  featureId: number
  feature: Partial<Feature>
}

export default function FeatureDetailPage({ featureId, feature }: Props) {
  return (
    <div style={{ padding: '16px 0', maxWidth: 900 }}>
      <ZoneSection color="blue" label="产品侧" sublabel="产品经理填写">
        <ProductZone featureId={featureId} description={feature.description ?? ''} />
      </ZoneSection>

      <ZoneSection color="purple" label="跨侧关联" sublabel="研发建立，产研共见">
        <CrossZone featureId={featureId} />
      </ZoneSection>

      <ZoneSection color="green" label="研发侧" sublabel="研发填写，用于 Skill 导出">
        <DevZone featureId={featureId} />
      </ZoneSection>
    </div>
  )
}
