import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import type { EntityCount } from '../../api/dashboard'
import { ENTITY_COLORS, ENTITY_LABELS } from '../../constants/entityColors'
import { CHART_TOOLTIP_STYLE } from '../../constants/chartStyles'

interface Props {
  data: EntityCount[]
}

export default function EntityDistributionChart({ data }: Props) {
  const chartData = data.map(d => ({ name: ENTITY_LABELS[d.type] ?? d.type, value: d.count, type: d.type }))

  return (
    <div style={{ background: 'var(--dam-shell-surface)', border: '1px solid var(--dam-shell-border)', borderRadius: 'var(--dam-radius-lg)', padding: 20 }}>
      <div style={{ fontSize: 'var(--dam-font-base)', fontWeight: 600, color: 'var(--dam-shell-text)', marginBottom: 16 }}>实体类型分布</div>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3} dataKey="value">
            {chartData.map((entry) => (
              <Cell key={entry.type} fill={ENTITY_COLORS[entry.type] ?? '#64748B'} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            formatter={(value: number, name: string) => [`${value} 个`, name]}
          />
          <Legend iconSize={10} wrapperStyle={{ color: 'var(--dam-shell-text-muted)', fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
