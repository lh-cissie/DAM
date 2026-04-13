import http from './http'

export interface EntityCount {
  type: string
  count: number
}

export interface RelationCount {
  type: string
  count: number
}

export interface DailyGrowth {
  date: string
  count: number
}

export interface HotNode {
  id: string
  entityType: string
  name: string
  connectionCount: number
}

export interface HotEdge {
  source: string
  target: string
  type: string
}

export interface DashboardStats {
  totalAssets: number
  totalRelations: number
  serviceCount: number
  apiCount: number
  recentAddedCount: number
  domainCount: number
  entityDistribution: EntityCount[]
  relationDistribution: RelationCount[]
  dailyGrowth: DailyGrowth[]
  hotNodes: HotNode[]
  hotEdges: HotEdge[]
}

export const getDashboardStats = () =>
  http.get<DashboardStats>('/api/v1/dashboard/stats').then(r => r.data)
