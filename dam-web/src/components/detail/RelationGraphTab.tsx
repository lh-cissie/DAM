import { useCallback, useEffect } from 'react'
import { Button, Spin, message } from 'antd'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  MarkerType,
} from 'reactflow'
import type { Node, Edge } from 'reactflow'
import dagre from 'dagre'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getSubgraph } from '../../api/assets'
import type { EntityType, RelationType } from '../../types'
import 'reactflow/dist/style.css'

const ENTITY_COLORS: Partial<Record<EntityType, string>> = {
  PRODUCT_LINE: '#1677ff',
  APPLICATION: '#52c41a',
  FEATURE: '#faad14',
  PAGE: '#722ed1',
  REQUIREMENT: '#eb2f96',
  DOMAIN: '#13c2c2',
  SERVICE: '#2f54eb',
  API: '#f5222d',
  DB_TABLE: '#fa541c',
  TECH_DOC: '#8c8c8c',
  CODE_PATH: '#595959',
}

function getLayoutedElements(nodes: Node[], edges: Edge[]) {
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: 'LR', ranksep: 80, nodesep: 50 })

  nodes.forEach(n => g.setNode(n.id, { width: 160, height: 40 }))
  edges.forEach(e => g.setEdge(e.source, e.target))

  dagre.layout(g)

  return {
    nodes: nodes.map(n => {
      const { x, y } = g.node(n.id)
      return { ...n, position: { x: x - 80, y: y - 20 } }
    }),
    edges,
  }
}

interface Props {
  entityType: EntityType
  id: number
}

export default function RelationGraphTab({ entityType, id }: Props) {
  const navigate = useNavigate()
  const [rfNodes, setNodes, onNodesChange] = useNodesState([])
  const [rfEdges, setEdges, onEdgesChange] = useEdgesState([])

  const { data, isLoading, isError } = useQuery({
    queryKey: ['subgraph', entityType, id],
    queryFn: () => getSubgraph(entityType, id),
  })

  useEffect(() => {
    if (!data) return

    const rawNodes: Node[] = data.nodes.map(n => ({
      id: n.id,
      data: {
        label: (
          <div style={{ fontSize: 12, textAlign: 'center', lineHeight: 1.4 }}>
            <div style={{ color: ENTITY_COLORS[n.entityType] ?? '#333', fontWeight: 600 }}>
              {n.entityType}
            </div>
            <div>{n.name}</div>
          </div>
        ),
        entityType: n.entityType,
        pgId: n.pgId,
      },
      position: { x: 0, y: 0 },
      style: {
        border: `2px solid ${ENTITY_COLORS[n.entityType] ?? '#d9d9d9'}`,
        borderRadius: 8,
        background: '#fff',
        width: 160,
        fontSize: 12,
        padding: '4px 8px',
      },
    }))

    const rawEdges: Edge[] = data.edges.map((e, idx) => ({
      id: `edge_${idx}`,
      source: e.source,
      target: e.target,
      label: e.relationType as RelationType,
      labelStyle: { fontSize: 10, fill: '#8c8c8c' },
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: '#bfbfbf' },
    }))

    const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(rawNodes, rawEdges)
    setNodes(layoutedNodes)
    setEdges(layoutedEdges)
  }, [data, setNodes, setEdges])

  const onNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      const { entityType: et, pgId } = node.data as { entityType: EntityType; pgId: number }
      if (et && pgId) {
        navigate(`/assets/${et.toLowerCase()}/${pgId}`)
      }
    },
    [navigate]
  )

  if (isLoading) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin />
      </div>
    )
  }

  if (isError) {
    return <div style={{ padding: 24, color: '#f5222d' }}>加载关系图失败</div>
  }

  return (
    <div style={{ position: 'relative', height: 500 }}>
      <Button
        size="small"
        style={{ position: 'absolute', top: 8, right: 8, zIndex: 10 }}
        onClick={() => navigate(`/graph?highlight=${entityType}_${id}`)}
      >
        在全局图谱中查看
      </Button>
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDoubleClick={onNodeDoubleClick}
        fitView
        attributionPosition="bottom-right"
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>
    </div>
  )
}
