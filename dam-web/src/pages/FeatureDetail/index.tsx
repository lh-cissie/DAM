import { useState } from 'react'
import { Button } from 'antd'
import { ExportOutlined } from '@ant-design/icons'
import type { Feature } from '../../types'
import ZoneSection from './ZoneSection'
import ProductZone from './ProductZone'
import CrossZone from './CrossZone'
import DevZone from './DevZone'
import SkillExportDrawer from './SkillExportDrawer'

interface Props {
  featureId: number
  feature: Partial<Feature>
}

export default function FeatureDetailPage({ featureId, feature }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div style={{ padding: '16px 0', maxWidth: 900 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Button
          icon={<ExportOutlined />}
          onClick={() => setDrawerOpen(true)}
          style={{ fontSize: 13 }}
        >
          导出 Skill
        </Button>
      </div>

      <ZoneSection color="blue" label="产品侧" sublabel="产品经理填写">
        <ProductZone featureId={featureId} description={feature.description ?? ''} />
      </ZoneSection>

      <ZoneSection color="purple" label="跨侧关联" sublabel="研发建立，产研共见">
        <CrossZone featureId={featureId} />
      </ZoneSection>

      <ZoneSection color="green" label="研发侧" sublabel="研发填写，用于 Skill 导出">
        <DevZone featureId={featureId} />
      </ZoneSection>

      <SkillExportDrawer
        featureId={featureId}
        featureName={feature.name}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  )
}
