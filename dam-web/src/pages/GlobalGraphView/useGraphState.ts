import { useCallback, useEffect, useRef, useState } from 'react'
import http from '../../api/http'

export function useGraphState() {
  const [graphState, setGraphState] = useState<any>(null)
  const [hasState, setHasState] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    http
      .get('/api/v1/graph/state')
      .then((res) => {
        const stateData = res.data
        if (stateData && typeof stateData === 'object' && Object.keys(stateData).length > 0) {
          setGraphState(stateData)
          setHasState(true)
        }
      })
      .catch(() => {})
  }, [])

  const saveState = useCallback((state: any) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      http.put('/api/v1/graph/state', { stateJson: JSON.stringify(state) }).catch(() => {})
    }, 500)
  }, [])

  const restoreState = useCallback(
    (graph: any) => {
      if (!graphState) return
      try {
        const parsed =
          typeof graphState.stateJson === 'string'
            ? JSON.parse(graphState.stateJson)
            : graphState.stateJson
        if (parsed?.zoom) graph.zoomTo(parsed.zoom)
        if (parsed?.translate) graph.translateTo(parsed.translate.x, parsed.translate.y)
      } catch {
        // ignore parse errors
      }
    },
    [graphState],
  )

  return { graphState, saveState, restoreState, hasState }
}
