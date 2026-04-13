import { useState } from 'react'
import http from '../../api/http'

export interface RangeConfig {
  type: 'product-line' | 'domain' | 'all'
  ids?: number[]
}

export interface GraphNode {
  id: string
  entityType: string
  name: string
  pgId: number
  summary?: string
}

export interface GraphEdge {
  source: string
  target: string
  relationType: string
}

export function useGraphData() {
  const [nodes, setNodes] = useState<GraphNode[]>([])
  const [edges, setEdges] = useState<GraphEdge[]>([])
  const [loading, setLoading] = useState(false)

  const loadGraph = async (config: RangeConfig) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('maxNodes', '500')

      if (config.type === 'product-line' && config.ids?.length) {
        params.set('groupIds', config.ids.join(','))
      } else if (config.type === 'domain' && config.ids?.length) {
        params.set('groupIds', config.ids.join(','))
        params.set('entityTypes', 'FEATURE,SERVICE,API,DB_TABLE,DOMAIN')
      }

      const res = await http.get(`/api/v1/graph/full?${params.toString()}`)
      const data = res.data as { nodes: any[]; edges: any[] }
      setNodes(data.nodes || [])
      setEdges(data.edges || [])
    } finally {
      setLoading(false)
    }
  }

  return { nodes, edges, loading, loadGraph }
}
