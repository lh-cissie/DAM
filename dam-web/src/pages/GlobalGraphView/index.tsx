import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Spin } from 'antd'
import GraphCanvas, { type GraphCanvasHandle } from './GraphCanvas'
import GraphToolbar from './GraphToolbar'
import FilterPanel from './FilterPanel'
import NodePreviewPanel from './NodePreviewPanel'
import RangeSelectorModal from './RangeSelectorModal'
import { useGraphData } from './useGraphData'
import { useGraphState } from './useGraphState'
import { useHighlight } from './useHighlight'
import type { RangeConfig } from './useGraphData'
import styles from './GlobalGraphView.module.css'

const GlobalGraphView: React.FC = () => {
  const [searchParams] = useSearchParams()
  const highlightParam = searchParams.get('highlight') // e.g. "FEATURE_10"

  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [selectedNode, setSelectedNode] = useState<any>(null)
  const [layoutType, setLayoutType] = useState<'dagre' | 'force'>('dagre')
  const [rangeModalOpen, setRangeModalOpen] = useState(false)

  const graphCanvasRef = useRef<GraphCanvasHandle>(null)
  // graphRef pointing to the G6 Graph instance (exposed from GraphCanvas internals via highlight hook)
  const graphInternalRef = useRef<any>(null)

  const { graphState, saveState, restoreState, hasState } = useGraphState()
  const { nodes, edges, loading, loadGraph } = useGraphData()

  const { highlightUpstream, highlightDownstream, clearHighlight } =
    useHighlight(graphInternalRef)

  useEffect(() => {
    if (!hasState) {
      setRangeModalOpen(true)
    } else {
      const rangeConfig: RangeConfig = graphState?.rangeConfig || { type: 'all' }
      loadGraph(rangeConfig)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasState])

  // Listen for context-menu highlight events from GraphCanvas
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (!detail) return
      if (detail.action === 'upstream') {
        highlightUpstream(detail.entityType, detail.pgId)
      } else if (detail.action === 'downstream') {
        highlightDownstream(detail.entityType, detail.pgId)
      } else if (detail.action === 'clear') {
        clearHighlight()
      }
    }
    window.addEventListener('dam:highlight', handler)
    return () => window.removeEventListener('dam:highlight', handler)
  }, [highlightUpstream, highlightDownstream, clearHighlight])

  const handleFilterChange = useCallback(
    (
      hiddenEntityTypes: Set<string>,
      hiddenRelationTypes: Set<string>,
      keyword: string,
    ) => {
      graphCanvasRef.current?.applyFilter(hiddenEntityTypes, hiddenRelationTypes, keyword)
    },
    [],
  )

  const handleConfirmRange = (config: RangeConfig) => {
    setRangeModalOpen(false)
    loadGraph(config)
    saveState({ rangeConfig: config })
  }

  return (
    <div className={styles.container}>
      <GraphToolbar
        layoutType={layoutType}
        onLayoutChange={setLayoutType}
        onFilter={() => setFilterPanelOpen(true)}
        onFitView={() => graphCanvasRef.current?.fitView()}
      />
      <div className={styles.canvasWrapper}>
        {loading ? <Spin size="large" className={styles.spin} /> : null}
        <GraphCanvas
          ref={graphCanvasRef}
          nodes={nodes}
          edges={edges}
          layoutType={layoutType}
          highlightParam={highlightParam}
          onNodeSelect={setSelectedNode}
          onStateChange={saveState}
        />
        {selectedNode && (
          <NodePreviewPanel
            node={selectedNode}
            onClose={() => setSelectedNode(null)}
            onHighlightUpstream={(entityType, pgId) =>
              highlightUpstream(entityType, pgId)
            }
            onHighlightDownstream={(entityType, pgId) =>
              highlightDownstream(entityType, pgId)
            }
            onClearHighlight={clearHighlight}
          />
        )}
        <FilterPanel
          open={filterPanelOpen}
          onClose={() => setFilterPanelOpen(false)}
          nodes={nodes}
          edges={edges}
          onFilterChange={handleFilterChange}
        />
      </div>
      <RangeSelectorModal open={rangeModalOpen} onConfirm={handleConfirmRange} />
    </div>
  )
}

export default GlobalGraphView
