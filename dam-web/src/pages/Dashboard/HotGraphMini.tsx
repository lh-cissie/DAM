import { useEffect, useRef } from 'react'
import { Empty, Spin, message as antMessage } from 'antd'
import { useNavigate } from 'react-router-dom'
import type { HotNode, HotEdge } from '../../api/dashboard'
import { ENTITY_COLORS } from '../../constants/entityColors'

interface Props {
  nodes: HotNode[]
  edges: HotEdge[]
  loading: boolean
}

export default function HotGraphMini({ nodes, edges, loading }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<any>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (loading || !containerRef.current || nodes.length === 0) return

    let G6: any
    let graph: any

    const initGraph = async () => {
      G6 = await import('@antv/g6')

      const container = containerRef.current!
      const width = container.clientWidth || 800
      const height = container.clientHeight || 360

      // Destroy previous instance
      if (graphRef.current) {
        graphRef.current.destroy()
        graphRef.current = null
      }

      const g6Nodes = nodes.map(n => ({
        id: `${n.entityType}_${n.id}`,
        data: {
          label: n.name.length > 12 ? n.name.slice(0, 12) + '…' : n.name,
          entityType: n.entityType,
          pgId: n.id,
          size: Math.min(12 + n.connectionCount * 2, 40),
          color: ENTITY_COLORS[n.entityType] ?? '#64748B',
        },
      }))

      const g6Edges = edges.map((e, i) => ({
        id: `e_${i}`,
        source: e.source,
        target: e.target,
        data: { label: e.type },
      }))

      graph = new G6.Graph({
        container,
        width,
        height,
        background: '#0F172A',
        layout: { type: 'force', preventOverlap: true, nodeSpacing: 20 },
        node: {
          style: (d: any) => ({
            fill: d.data.color,
            r: d.data.size / 2,
            label: d.data.label,
            labelFill: '#F1F5F9',
            labelFontSize: 10,
            labelPlacement: 'bottom',
            cursor: 'pointer',
          }),
        },
        edge: {
          style: {
            stroke: '#334155',
            lineWidth: 1,
            endArrow: true,
            endArrowSize: 6,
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
        let nodeData: any = null
        try { nodeData = graph.getNodeData(nodeId) } catch { /* ignore */ }

        const entityType: string = nodeData?.data?.entityType ?? ''
        const pgId: string = nodeData?.data?.pgId ?? ''

        if (!entityType || !pgId || isNaN(Number(pgId))) {
          antMessage.error('节点数据异常')
          return
        }
        navigate(`/assets/${entityType.toLowerCase().replace(/_/g, '_')}/${pgId}`)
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
