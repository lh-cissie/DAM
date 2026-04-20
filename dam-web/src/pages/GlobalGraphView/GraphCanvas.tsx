import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Graph } from '@antv/g6'
import type { GraphNode, GraphEdge } from './useGraphData'

const NODE_COLORS: Record<string, string> = {
  PRODUCT_LINE: '#0ea5e9',
  APPLICATION: '#06b6d4',
  FEATURE: '#f97316',
  PAGE: '#ec4899',
  REQUIREMENT: '#fb923c',
  DOMAIN: '#f59e0b',
  SERVICE: '#22c55e',
  API: '#3b82f6',
  DB_TABLE: '#ef4444',
  TECH_DOC: '#6b7280',
  CODE_PATH: '#8b5cf6',
}

const EDGE_COLORS: Record<string, string> = {
  CALLS: '#1677FF',
  DEPENDS_ON: '#FA8C16',
  READS: '#52C41A',
  WRITES: '#FF4D4F',
  OWNS: '#722ED1',
  MAPPED_TO: '#8C8C8C',
  DEFINES: '#13C2C2',
  DESCRIBES: '#8C8C8C',
}

export interface GraphCanvasHandle {
  fitView: () => void
  applyFilter: (
    hiddenEntityTypes: Set<string>,
    hiddenRelationTypes: Set<string>,
    keyword: string,
  ) => void
}

interface Props {
  nodes: GraphNode[]
  edges: GraphEdge[]
  layoutType: 'dagre' | 'force'
  highlightParam: string | null
  onNodeSelect: (node: any) => void
  onStateChange: (state: any) => void
}

const GraphCanvas = forwardRef<GraphCanvasHandle, Props>(
  ({ nodes, edges, layoutType, highlightParam, onNodeSelect, onStateChange }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null)
    const graphRef = useRef<Graph | null>(null)
    const navigate = useNavigate()
    const contextMenuRef = useRef<HTMLDivElement>(null)

    // Expose fitView and applyFilter via ref
    useImperativeHandle(ref, () => ({
      fitView: () => {
        graphRef.current?.fitView()
      },
      applyFilter: (
        hiddenEntityTypes: Set<string>,
        hiddenRelationTypes: Set<string>,
        keyword: string,
      ) => {
        const graph = graphRef.current
        if (!graph) return
        const allNodes = graph.getNodeData()
        const allEdges = graph.getEdgeData()

        allNodes.forEach((n: any) => {
          const entityType: string = n.data?.entityType || ''
          const name: string = n.data?.name || n.id || ''
          const hidden = hiddenEntityTypes.has(entityType)
          const keywordMatch =
            keyword === '' || name.toLowerCase().includes(keyword.toLowerCase())

          if (hidden) {
            graph.setElementState(n.id, ['inactive'])
          } else if (!keywordMatch) {
            graph.setElementState(n.id, ['dim'])
          } else {
            graph.setElementState(n.id, [])
          }
        })

        allEdges.forEach((e: any) => {
          const relationType: string = e.data?.relationType || ''
          const hidden = hiddenRelationTypes.has(relationType)
          graph.setElementState(e.id, hidden ? ['inactive'] : [])
        })

        graph.draw()
      },
    }))

    // Init graph
    useEffect(() => {
      if (!containerRef.current) return

      const container = containerRef.current
      const width = container.clientWidth || 800
      const height = container.clientHeight || 600

      const graph = new Graph({
        container: container,
        width,
        height,
        autoFit: 'view',
        behaviors: ['drag-canvas', 'zoom-canvas', 'drag-element', 'click-select'],
        plugins: [{ type: 'minimap', size: [160, 100], className: 'dam-g6-minimap' } as any],
        layout: {
          type: 'dagre',
          rankdir: 'TB',
          nodesep: 40,
          ranksep: 80,
        },
        node: {
          style: (d: any) => {
            const entityType: string = d.data?.entityType || ''
            const color = NODE_COLORS[entityType] || '#8C8C8C'
            const states: string[] = d.states || []
            const isInactive = states.includes('inactive') || states.includes('dim')
            const rawName = d.data?.name || d.id || ''
            const displayName = rawName.length > 16 ? rawName.slice(0, 14) + '\u2026' : rawName
            return {
              fill: isInactive ? '#1f2937' : '#1e2433',
              stroke: isInactive ? '#374151' : color,
              lineWidth: isInactive ? 1 : 2,
              radius: 8,
              size: [160, 48],
              labelText: displayName,
              labelFill: isInactive ? '#4b5563' : '#f3f4f6',
              labelFontSize: 12,
              labelFontWeight: 500,
              opacity: isInactive ? 0.35 : 1,
            }
          },
        },
        edge: {
          style: (d: any) => {
            const relationType: string = d.data?.relationType || ''
            const color = EDGE_COLORS[relationType] || '#6b7280'
            const states: string[] = d.states || []
            const isInactive = states.includes('inactive')
            const lineWidth = relationType === 'DEPENDS_ON' ? 3 : relationType === 'CALLS' ? 2 : 1
            const lineDash = (relationType === 'DEPENDS_ON' || relationType === 'CALLS') ? [] : [4, 2]
            return {
              stroke: isInactive ? '#374151' : color,
              lineWidth: isInactive ? 1 : lineWidth,
              lineDash: isInactive ? [4, 2] : lineDash,
              labelText: relationType === 'DEPENDS_ON' || relationType === 'CALLS' ? relationType : '',
              labelFontSize: 10,
              endArrow: true,
              opacity: isInactive ? 0.2 : 0.8,
            }
          },
        },
      })

      graphRef.current = graph

      // node:click -> select
      graph.on('node:click', (evt: any) => {
        const model = evt.target?.model || evt.item?.getModel?.() || evt.itemId
        if (!model) return
        const nodeData = graph.getNodeData(typeof model === 'string' ? model : model.id)
        if (nodeData) {
          onNodeSelect({
            id: nodeData.id,
            entityType: nodeData.data?.entityType || '',
            name: nodeData.data?.name || nodeData.id,
            pgId: nodeData.data?.pgId || 0,
            summary: nodeData.data?.summary,
          })
        }
        hideContextMenu()
      })

      // node:dblclick -> navigate
      graph.on('node:dblclick', (evt: any) => {
        const model = evt.target?.model || evt.item?.getModel?.() || evt.itemId
        if (!model) return
        const nodeData = graph.getNodeData(typeof model === 'string' ? model : model.id)
        if (nodeData?.data?.entityType && nodeData.data?.pgId) {
          navigate(
            `/assets/${(nodeData.data.entityType as string).toLowerCase()}/${nodeData.data.pgId}`,
          )
        }
      })

      // node:contextmenu -> right-click menu
      graph.on('node:contextmenu', (evt: any) => {
        evt.preventDefault?.()
        const model = evt.target?.model || evt.item?.getModel?.() || evt.itemId
        if (!model) return
        const nodeData = graph.getNodeData(typeof model === 'string' ? model : model.id)
        if (!nodeData) return
        showContextMenu(evt.client?.x ?? evt.x, evt.client?.y ?? evt.y, nodeData)
      })

      // canvas:click -> hide context menu
      graph.on('canvas:click', () => {
        hideContextMenu()
      })

      // Track zoom/translate for state persistence
      graph.on('afterzoom', () => {
        const zoom = graph.getZoom()
        onStateChange({ zoom })
      })

      // Resize observer
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width: w, height: h } = entry.contentRect
          if (w > 0 && h > 0) {
            graph.setSize(w, h)
          }
        }
      })
      resizeObserver.observe(container)

      return () => {
        resizeObserver.disconnect()
        graph.destroy()
        graphRef.current = null
      }
      // Only run once on mount
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Update layout when layoutType changes
    useEffect(() => {
      const graph = graphRef.current
      if (!graph) return
      if (layoutType === 'dagre') {
        graph.setLayout({ type: 'dagre', rankdir: 'TB', nodesep: 40, ranksep: 80 })
      } else {
        graph.setLayout({
          type: 'force',
          linkDistance: 100,
          nodeStrength: -50,
          edgeStrength: 0.5,
          preventOverlap: true,
          nodeSize: 40,
        })
      }
      graph.layout()
    }, [layoutType])

    // Load data when nodes/edges change
    useEffect(() => {
      const graph = graphRef.current
      if (!graph) return
      if (nodes.length === 0 && edges.length === 0) return

      const graphData = {
        nodes: nodes.map((n) => ({
          id: n.id,
          data: {
            entityType: n.entityType,
            name: n.name,
            pgId: n.pgId,
            summary: n.summary,
          },
        })),
        edges: edges.map((e, idx) => ({
          id: `edge-${e.source}-${e.target}-${idx}`,
          source: e.source,
          target: e.target,
          data: {
            relationType: e.relationType,
          },
        })),
      }

      graph.setData(graphData)
      graph.render().then(() => {
        // Highlight specific node if highlightParam provided
        if (highlightParam) {
          const targetNode = nodes.find(
            (n) => n.id === highlightParam || n.name === highlightParam,
          )
          if (targetNode) {
            graph.focusElement(targetNode.id)
            graph.setElementState(targetNode.id, ['selected'])
          }
        }
      })
    }, [nodes, edges, highlightParam])

    // Context menu helpers
    const hideContextMenu = () => {
      if (contextMenuRef.current) {
        contextMenuRef.current.style.display = 'none'
      }
    }

    const contextNodeRef = useRef<any>(null)

    const showContextMenu = (x: number, y: number, nodeData: any) => {
      contextNodeRef.current = nodeData
      if (contextMenuRef.current) {
        contextMenuRef.current.style.display = 'block'
        contextMenuRef.current.style.left = `${x}px`
        contextMenuRef.current.style.top = `${y}px`
      }
    }

    return (
      <div style={{ position: 'relative', flex: 1, width: '100%', height: '100%' }}>
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
        {/* Right-click context menu */}
        <div
          ref={contextMenuRef}
          style={{
            display: 'none',
            position: 'fixed',
            background: '#fff',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            borderRadius: 6,
            padding: '4px 0',
            zIndex: 9999,
            minWidth: 140,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <ContextMenuItem
            label="高亮上游"
            onClick={async () => {
              hideContextMenu()
              const node = contextNodeRef.current
              if (!node) return
              import('./useHighlight').then(({ useHighlight: _ }) => {
                // useHighlight is a hook so we can't call it here directly.
                // Instead dispatch a custom event for the parent to handle.
                window.dispatchEvent(
                  new CustomEvent('dam:highlight', {
                    detail: {
                      action: 'upstream',
                      entityType: node.data?.entityType,
                      pgId: node.data?.pgId,
                    },
                  }),
                )
              })
            }}
          />
          <ContextMenuItem
            label="高亮下游"
            onClick={() => {
              hideContextMenu()
              const node = contextNodeRef.current
              if (!node) return
              window.dispatchEvent(
                new CustomEvent('dam:highlight', {
                  detail: {
                    action: 'downstream',
                    entityType: node.data?.entityType,
                    pgId: node.data?.pgId,
                  },
                }),
              )
            }}
          />
          <ContextMenuItem
            label="清除高亮"
            onClick={() => {
              hideContextMenu()
              window.dispatchEvent(new CustomEvent('dam:highlight', { detail: { action: 'clear' } }))
            }}
          />
          <div style={{ height: 1, background: '#f0f0f0', margin: '4px 0' }} />
          <ContextMenuItem
            label="查看详情"
            onClick={() => {
              hideContextMenu()
              const node = contextNodeRef.current
              if (!node) return
              if (node.data?.entityType && node.data?.pgId) {
                navigate(
                  `/assets/${(node.data.entityType as string).toLowerCase()}/${node.data.pgId}`,
                )
              }
            }}
          />
        </div>
      </div>
    )
  },
)

GraphCanvas.displayName = 'GraphCanvas'

function ContextMenuItem({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <div
      onClick={onClick}
      style={{
        padding: '6px 16px',
        cursor: 'pointer',
        fontSize: 14,
        color: '#262626',
        transition: 'background 0.2s',
      }}
      onMouseEnter={(e) => {
        ;(e.currentTarget as HTMLElement).style.background = '#f5f5f5'
      }}
      onMouseLeave={(e) => {
        ;(e.currentTarget as HTMLElement).style.background = 'transparent'
      }}
    >
      {label}
    </div>
  )
}

export default GraphCanvas
