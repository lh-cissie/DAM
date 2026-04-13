import { useState, useCallback, useEffect } from 'react'
import { Button, Result, Skeleton, Spin } from 'antd'
import { ReloadOutlined, AppstoreOutlined, ShareAltOutlined, ApiOutlined,
         CodeOutlined, RiseOutlined, ClusterOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { getDashboardStats } from '../../api/dashboard'
import KpiCard from './KpiCard'
import EntityDistributionChart from './EntityDistributionChart'
import RelationDistributionChart from './RelationDistributionChart'
import GrowthTrendChart from './GrowthTrendChart'
import HotGraphMini from './HotGraphMini'
import styles from './Dashboard.module.css'

const KPI_CONFIG = [
  { key: 'totalAssets',     title: '资产总数',   icon: <AppstoreOutlined />, color: '#3B82F6' },
  { key: 'totalRelations',  title: '关联关系',   icon: <ShareAltOutlined />, color: '#06B6D4' },
  { key: 'serviceCount',    title: '服务数量',   icon: <ApiOutlined />,      color: '#10B981' },
  { key: 'apiCount',        title: 'API 数量',   icon: <CodeOutlined />,     color: '#22C55E' },
  { key: 'recentAddedCount',title: '7日新增',    icon: <RiseOutlined />,     color: '#F59E0B', suffix: '+' },
  { key: 'domainCount',     title: '覆盖域数',   icon: <ClusterOutlined />,  color: '#8B5CF6' },
] as const

function formatTime(ts: number | null): string {
  if (!ts) return '—'
  const diff = Math.floor((Date.now() - ts) / 1000)
  if (diff < 60) return '刚刚'
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
  return `${Math.floor(diff / 3600)} 小时前`
}

export default function DashboardPage() {
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: getDashboardStats,
    retry: 1,
  })

  useEffect(() => {
    if (data && !isFetching && !isError) {
      setLastUpdated(Date.now())
    }
  }, [data, isFetching, isError])

  const handleRefresh = useCallback(() => {
    refetch()
  }, [refetch])

  if (isError && !data) {
    return (
      <div className={styles.container}>
        <div className={styles.errorContainer}>
          <Result
            status="error"
            title="数据加载失败"
            subTitle="请检查后端服务连接"
            extra={<Button type="primary" onClick={handleRefresh}>重试</Button>}
          />
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <span className={styles.headerTitle}>
          <span style={{ color: 'var(--dam-accent)' }}>◆</span> 资产大屏
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className={styles.lastUpdated}>最后更新：{formatTime(lastUpdated)}</span>
          <Button
            size="small"
            icon={<ReloadOutlined spin={isFetching} />}
            onClick={handleRefresh}
            aria-label={isFetching ? '刷新中' : '刷新数据'}
            aria-busy={isFetching}
            style={{ background: 'var(--dam-shell-surface)', borderColor: 'var(--dam-shell-border)', color: 'var(--dam-shell-text)' }}
          >
            刷新
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className={styles.kpiRow}>
        {isLoading
          ? KPI_CONFIG.map(cfg => (
              <div key={cfg.key} className={styles.skeletonCard}>
                <Skeleton active paragraph={{ rows: 1 }} title={{ width: '60%' }} />
              </div>
            ))
          : KPI_CONFIG.map(cfg => {
              const value = data?.[cfg.key as keyof typeof data]
              const displayValue = typeof value === 'number' ? value : 0
              return (
                <KpiCard
                  key={cfg.key}
                  title={cfg.title}
                  value={displayValue}
                  icon={cfg.icon}
                  accentColor={cfg.color}
                  suffix={'suffix' in cfg ? cfg.suffix : undefined}
                />
              )
            })
        }
      </div>

      {/* Charts Row */}
      <div className={styles.chartsRow}>
        {isLoading ? (
          <>
            {[0,1,2].map(i => (
              <div key={i} style={{ background: 'var(--dam-shell-surface)', border: '1px solid var(--dam-shell-border)', borderRadius: 'var(--dam-radius-lg)', padding: 20, height: 280 }}>
                <Skeleton active paragraph={{ rows: 4 }} />
              </div>
            ))}
          </>
        ) : (
          <>
            <EntityDistributionChart data={data?.entityDistribution ?? []} />
            <RelationDistributionChart data={data?.relationDistribution ?? []} />
            <GrowthTrendChart data={data?.dailyGrowth ?? []} />
          </>
        )}
      </div>

      {/* Hot Graph */}
      <div className={styles.hotGraphSection}>
        <div className={styles.sectionTitle}>热点关系图 <span style={{ color: 'var(--dam-shell-text-muted)', fontWeight: 400, fontSize: 'var(--dam-font-sm)' }}>（连接最多的 Top 20 节点）</span></div>
        <div className={styles.hotGraphContainer}>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12 }}>
              <Spin /><span style={{ color: 'var(--dam-shell-text-muted)' }}>图谱加载中...</span>
            </div>
          ) : (
            <HotGraphMini
              nodes={data?.hotNodes ?? []}
              edges={data?.hotEdges ?? []}
              loading={false}
            />
          )}
        </div>
      </div>
    </div>
  )
}
