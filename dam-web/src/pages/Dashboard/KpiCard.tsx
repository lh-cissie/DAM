import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

interface Props {
  title: string
  value: number
  icon: ReactNode
  accentColor: string
  suffix?: string
}

function useCountUp(target: number, duration = 1000) {
  const [count, setCount] = useState(0)
  const raf = useRef<number>(0)

  useEffect(() => {
    if (target === 0) {
      setCount(0)
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.floor(eased * target))
      if (progress < 1) raf.current = requestAnimationFrame(step)
      else setCount(target)
    }
    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [target, duration])

  return count
}

export default function KpiCard({ title, value, icon, accentColor, suffix }: Props) {
  const displayValue = useCountUp(value)

  return (
    <div
      style={{
        background: 'var(--dam-shell-surface)',
        border: '1px solid var(--dam-shell-border)',
        borderRadius: 'var(--dam-radius-lg)',
        padding: '20px 20px 20px 0',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        overflow: 'hidden',
        position: 'relative',
        flex: 1,
        minWidth: 140,
      }}
    >
      {/* Left accent bar */}
      <div
        style={{
          width: 4,
          height: '100%',
          background: accentColor,
          position: 'absolute',
          left: 0,
          top: 0,
          borderRadius: '12px 0 0 12px',
        }}
      />

      {/* Icon */}
      <div
        style={{
          marginLeft: 16,
          width: 40,
          height: 40,
          borderRadius: 'var(--dam-radius-md)',
          background: `${accentColor}22`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 20,
          color: accentColor,
          flexShrink: 0,
        }}
      >
        {icon}
      </div>

      {/* Content */}
      <div>
        <div
          style={{
            fontSize: 'var(--dam-font-2xl)',
            fontWeight: 700,
            color: 'var(--dam-shell-text)',
            lineHeight: 1.1,
          }}
        >
          {displayValue}
          {suffix}
        </div>
        <div
          style={{
            fontSize: 'var(--dam-font-sm)',
            color: 'var(--dam-shell-text-muted)',
            marginTop: 4,
          }}
        >
          {title}
        </div>
      </div>
    </div>
  )
}
