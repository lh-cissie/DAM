import { useEffect, useRef } from 'react'
import { Empty, Spin, message as antMessage } from 'antd'
import { useNavigate } from 'react-router-dom'
import type { HotNode, HotEdge } from '../../api/dashboard'
import { ENTITY_COLORS } from '../../constants/entityColors'
import type { Graph, GraphOptions } from '@antv/g6'

interface Props {
  nodes: HotNode[]
  edges: HotEdge[]
  loading: boolean
}

// Graph configuration constants
const GRAPH_CONFIG = {
  NODE_SIZE_MIN: 12,
  NODE_SIZE_PER_CONNECTION: 2,
  NODE_SIZE_MAX: 40,
  LABEL_FONT_SIZE: 10,
  NODE_LABEL_CHAR_LIMIT: 12,
  CONTAINER_WIDTH_DEFAULT: 800,
  CONTAINER_HEIGHT_DEFAULT: 360,
  NODE_SPACING: 20,
  EDGE_ARROW_SIZE: 6,
} as const

export default function HotGraphMini({ nodes, edges, loading }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<Graph | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (loading || !containerRef.current || nodes.length === 0) return

    const initGraph = async () => {
      const G6Module = await import('@antv/g6')
      const G6 = G6Module.Graph

      const container = containerRef.current!
      const width = container.clientWidth || GRAPH_CONFIG.CONTAINER_WIDTH_DEFAULT
      const height = container.clientHeight || GRAPH_CONFIG.CONTAINER_HEIGHT_DEFAULT

      // Destroy previous instance
      if (graphRef.current) {
        graphRef.current.destroy()
        graphRef.current = null
      }

      const g6Nodes = nodes.map(n => ({
        id: `${n.entityType}_${n.id}`,
        data: {
          label: n.name.length > GRAPH_CONFIG.NODE_LABEL_CHAR_LIMIT ? n.name.slice(0, GRAPH_CONFIG.NODE_LABEL_CHAR_LIMIT) + '…' : n.name,
          entityType: n.entityType,
          pgId: n.id,
          size: Math.min(GRAPH_CONFIG.NODE_SIZE_MIN + n.connectionCount * GRAPH_CONFIG.NODE_SIZE_PER_CONNECTION, GRAPH_CONFIG.NODE_SIZE_MAX),
          color: ENTITY_COLORS[n.entityType] ?? '#64748B',
        },
      }))

      const g6Edges = edges.map((e) => ({
        id: `${e.source}_${e.target}`,
        source: e.source,
        target: e.target,
        data: { label: e.type },
      }))

      const graph: Graph = new G6({
        container,
        width,
        height,
        background: '#0F172A',
        layout: { type: 'force', preventOverlap: true, nodeSpacing: GRAPH_CONFIG.NODE_SPACING },
        node: {
          style: (d: any) => ({
            fill: d.data.color,
            r: d.data.size / 2,
            label: d.data.label,
            labelFill: '#F1F5F9',
            labelFontSize: GRAPH_CONFIG.LABEL_FONT_SIZE,
            labelPlacement: 'bottom',
            cursor: 'pointer',
          }),
        },
        edge: {
          style: {
            stroke: '#334155',
            lineWidth: 1,
            endArrow: true,
            endArrowSize: GRAPH_CONFIG.EDGE_ARROW_SIZE,
          },
        },
        behaviors: ['zoom-canvas', 'drag-canvas'],
        plugins: [],
      })

      graph.setData({ nodes: g6Nodes, edges: g6Edges })
      await graph.render()
      graphRef.current = graph

      graph.on('node:click', (evt: any) => {
        // G6 v5: evt.target is the graph element; evt.target.id is the node ID string
        // Node IDs are stored as "ENTITY_TYPE_pgId" (e.g. "SERVICE_1", "DB_TABLE_2")
        // We can't split on '_' because entity types contain underscores.
        // Instead, read entityType and pgId from node model data.
        const nodeId: string = evt.target?.id ?? ''
        if (!nodeId) { antMessage.error('节点数据异常'); return }

        // Retrieve node data from graph model
        let nodeData: unknown = null
        try { nodeData = graph.getNodeData(nodeId) } catch { /* ignore */ }

        const entityType: string = (nodeData as any)?.data?.entityType ?? ''
        const pgId: string = (nodeData as any)?.data?.pgId ?? ''

        if (!entityType || !pgId || isNaN(Number(pgId))) {
          antMessage.error('节点数据异常')
          return
        }
        navigate(`/assets/${entityType.toLowerCase()}/${pgId}`)
      })
    }

    initGraph().catch(console.error)

    return () => {
      if (graphRef.current) {
        graphRef.current.destroy()
        graphRef.current = null
      }
    }
  }, [nodes, edges, loading, navigate])

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 12 }}>
        <Spin /><span style={{ color: 'var(--dam-shell-text-muted)' }}>图谱加载中...</span>
      </div>
    )
  }

  if (nodes.length === 0) {
    return (
      <Empty
        description={<span style={{ color: 'var(--dam-shell-text-muted)' }}>添加资产后图谱将自动呈现</span>}
        style={{ color: 'var(--dam-shell-text-muted)', paddingTop: 40 }}
      />
    )
  }

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
