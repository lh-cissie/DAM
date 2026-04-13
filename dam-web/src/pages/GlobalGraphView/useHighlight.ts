import { RefObject } from 'react'
import http from '../../api/http'

export function useHighlight(graphRef: RefObject<any>) {
  const clearAll = () => {
    const graph = graphRef.current
    if (!graph) return
    const nodeIds: string[] = graph.getNodeData().map((n: any) => n.id)
    nodeIds.forEach((id) => {
      graph.setElementState(id, [])
    })
    const edgeIds: string[] = graph.getEdgeData().map((e: any) => e.id)
    edgeIds.forEach((id) => {
      graph.setElementState(id, [])
    })
    graph.draw()
  }

  const highlightUpstream = async (entityType: string, pgId: number) => {
    const graph = graphRef.current
    if (!graph) return
    try {
      clearAll()
      const res = await http.get(
        `/api/v1/graph/upstream?type=${entityType}&id=${pgId}&depth=3`,
      )
      const upstreamNodes: string[] = (res.data.data || []).map((n: any) => n.nodeId)
      const upstreamSet = new Set(upstreamNodes)
      const allNodeIds: string[] = graph.getNodeData().map((n: any) => n.id)
      allNodeIds.forEach((id) => {
        graph.setElementState(id, upstreamSet.has(id) ? ['highlight-upstream'] : ['inactive'])
      })
      graph.draw()
    } catch {
      // ignore errors
    }
  }

  const highlightDownstream = async (entityType: string, pgId: number) => {
    const graph = graphRef.current
    if (!graph) return
    try {
      clearAll()
      const res = await http.get(
        `/api/v1/graph/downstream?type=${entityType}&id=${pgId}&depth=3`,
      )
      const downstreamNodes: string[] = (res.data.data || []).map((n: any) => n.nodeId)
      const downstreamSet = new Set(downstreamNodes)
      const allNodeIds: string[] = graph.getNodeData().map((n: any) => n.id)
      allNodeIds.forEach((id) => {
        graph.setElementState(
          id,
          downstreamSet.has(id) ? ['highlight-downstream'] : ['inactive'],
        )
      })
      graph.draw()
    } catch {
      // ignore errors
    }
  }

  const clearHighlight = () => {
    clearAll()
  }

  return { highlightUpstream, highlightDownstream, clearHighlight }
}
