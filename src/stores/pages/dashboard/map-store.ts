import { create } from 'zustand'

interface MapStore {
  isDrawingMode: boolean
  isMeasuring: boolean
  showControls: boolean
  activeLayerIds: string[]
  setDrawingMode: (enabled: boolean) => void
  setMeasuring: (enabled: boolean) => void
  setShowControls: (show: boolean) => void
  toggleLayer: (layerId: string) => void
  resetMapState: () => void
}

/**
 * Store for managing map UI state such as drawing tools, measurement modes, and layer visibility.
 * 
 * This store is designed for future map UI features. Currently, the MapView component
 * is controlled via props from the Dashboard store. As map features grow (drawing tools,
 * layer controls, measurement tools), this store will manage that UI state.
 * 
 * This keeps map UI state separate from data state (which lives in dashboard-store).
 * 
 * Usage Example:
 * ```typescript
 * // Future usage in map control components:
 * // const isDrawing = useMapStore(state => state.isDrawingMode)
 * // const setDrawing = useMapStore(state => state.setDrawingMode)
 * // const activeLayerIds = useMapStore(state => state.activeLayerIds)
 * ```
 */
export const useMapStore = create<MapStore>((set) => ({
  isDrawingMode: false,
  isMeasuring: false,
  showControls: true,
  activeLayerIds: [],
  
  setDrawingMode: (enabled) => {
    set((state) => ({
      isDrawingMode: enabled,
      // Drawing and measuring are mutually exclusive
      isMeasuring: enabled ? false : state.isMeasuring,
    }))
  },
  
  setMeasuring: (enabled) => {
    set((state) => ({
      isMeasuring: enabled,
      // Drawing and measuring are mutually exclusive
      isDrawingMode: enabled ? false : state.isDrawingMode,
    }))
  },
  
  setShowControls: (show) => {
    set({ showControls: show })
  },
  
  toggleLayer: (layerId) => {
    set((state) => {
      const isActive = state.activeLayerIds.includes(layerId)
      return {
        activeLayerIds: isActive
          ? state.activeLayerIds.filter((id) => id !== layerId)
          : [...state.activeLayerIds, layerId],
      }
    })
  },
  
  resetMapState: () => {
    set({
      isDrawingMode: false,
      isMeasuring: false,
      showControls: true,
      activeLayerIds: [],
    })
  },
}))

