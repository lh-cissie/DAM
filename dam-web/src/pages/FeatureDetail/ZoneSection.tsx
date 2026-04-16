import type { ReactNode } from 'react'

const ZONE_COLORS = {
  blue:   { border: '#3B82F6', headerBg: '#EFF6FF', labelColor: '#1D4ED8' },
  purple: { border: '#8B5CF6', headerBg: '#FAF5FF', labelColor: '#5B21B6' },
  green:  { border: '#10B981', headerBg: '#F0FDF4', labelColor: '#065F46' },
}

interface Props {
  color: 'blue' | 'purple' | 'green'
  label: string
  sublabel?: string
  children: ReactNode
}

export default function ZoneSection({ color, label, sublabel, children }: Props) {
  const c = ZONE_COLORS[color]
  return (
    <div style={{ borderLeft: `4px solid ${c.border}`, marginBottom: 24, borderRadius: '0 8px 8px 0' }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '7px 16px', background: c.headerBg,
        borderBottom: `1px solid ${c.border}30`,
      }}>
        <div style={{
          width: 8, height: 8, borderRadius: '50%',
          background: c.border, flexShrink: 0,
        }} />
        <span style={{ fontWeight: 700, fontSize: 13, color: c.labelColor }}>{label}</span>
        {sublabel && (
          <span style={{ fontSize: 11, color: '#9CA3AF', marginLeft: 4 }}>{sublabel}</span>
        )}
      </div>
      <div style={{ padding: '14px 16px', background: '#fff' }}>
        {children}
      </div>
    </div>
  )
}
