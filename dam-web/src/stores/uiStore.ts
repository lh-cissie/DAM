import { create } from 'zustand'

export type ActiveView = 'product' | 'dev' | 'graph' | 'skill'

interface UiState {
  activeView: ActiveView
  selectedNodeId: string | null
  setActiveView: (view: ActiveView) => void
  setSelectedNodeId: (id: string | null) => void
}

export const useUiStore = create<UiState>((set) => ({
  activeView: 'product',
  selectedNodeId: null,
  setActiveView: (view) => set({ activeView: view }),
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),
}))
