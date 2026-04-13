import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import type { RelationCount } from '../../api/dashboard'
import { CHART_TOOLTIP_STYLE } from '../../constants/chartStyles'

interface Props {
  data: RelationCount[]
}

export default function RelationDistributionChart({ data }: Props) {
  return (
    <div style={{ background: 'var(--dam-shell-surface)', border: '1px solid var(--dam-shell-border)', borderRadius: 'var(--dam-radius-lg)', padding: 20 }}>
      <div style={{ fontSize: 'var(--dam-font-base)', fontWeight: 600, color: 'var(--dam-shell-text)', marginBottom: 16 }}>关联类型分布</div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ bottom: 20 }}>
          <XAxis dataKey="type" tick={{ fill: '#94A3B8', fontSize: 11 }} angle={-30} textAnchor="end" />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            formatter={(value: number) => [`${value} 条`, '数量']}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {data.map((item, i) => (
              <Cell key={`${item.type}-${i}`} fill={i % 2 === 0 ? '#3B82F6' : '#2563EB'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
