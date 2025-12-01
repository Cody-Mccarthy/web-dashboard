import { create } from 'zustand'
import { type TreatmentBlock, type FieldMetadata } from '@/types/api/fields'
import { type Source } from '@/types/domain/source'
import { type Field } from '@/types/domain/field'

interface DashboardStore {
  selectedSource: Source | null
  /**
   * Holds full field data with zones, loaded on-demand via `useFieldDetailsQuery()`.
   * This is separate from `selectedSource` (which may be lightweight) to enable lazy loading.
   * Selectors prefer `detailedField` over `selectedSource` when available.
   */
  detailedField: Field | null
  selectedBlockId: number | null
  moveSeq: number
  initSeq: number
  /**
   * Controls which dashboard view is active when a field is selected.
   * - 'field' renders the FieldView
   * - 'jobCreation' renders the JobCreationView
   */
  currentView: 'field' | 'jobCreation'
  setSelectedSource: (source: Source | null) => void
  /**
   * Action to update detailed field when zones are loaded.
   * Called by Dashboard component when `useFieldDetailsQuery()` returns data.
   */
  setDetailedField: (field: Field | null) => void
  clearSource: () => void
  setSelectedBlockId: (blockId: number | null) => void
  clearBlockSelection: () => void
  incrementMoveSeq: () => void
  resetMapState: () => void
  retryMapInit: () => void
  setCurrentView: (view: 'field' | 'jobCreation') => void
}

/**
 * Store for managing Dashboard page state: the selected field (as a `Source`)
 * and a `moveSeq` counter used to trigger map camera updates. The store
 * automatically increments `moveSeq` whenever the selected source changes or
 * is cleared so the map can smoothly animate to the latest focus.
 */
export const useDashboardStore = create<DashboardStore>((set) => ({
  selectedSource: null,
  detailedField: null,
  selectedBlockId: null,
  moveSeq: 0,
  initSeq: 0,
  currentView: 'field',

  setSelectedSource: (source) => {
    set((state) => ({
      selectedSource: source,
      selectedBlockId: null, // Clear block selection when field changes
      detailedField: null, // Clear detailed field when source changes (will be loaded on-demand)
      moveSeq: state.moveSeq + 1,
      // When a new source is selected, always start on the Field view.
      currentView: 'field',
    }))
  },

  setDetailedField: (field) => {
    set({ detailedField: field })
  },

  clearSource: () => {
    set((state) => ({
      selectedSource: null,
      selectedBlockId: null, // Clear block selection when field is cleared
      detailedField: null, // Clear detailed field when source is cleared
      moveSeq: state.moveSeq + 1,
      // Clearing the source resets the view back to the default Field view.
      currentView: 'field',
    }))
  },

  setSelectedBlockId: (blockId) => {
    set({ selectedBlockId: blockId })
  },

  clearBlockSelection: () => {
    set({ selectedBlockId: null })
  },

  incrementMoveSeq: () => {
    set((state) => ({
      moveSeq: state.moveSeq + 1,
    }))
  },

  resetMapState: () => {
    set(() => ({
      selectedSource: null,
      selectedBlockId: null,
      detailedField: null,
      moveSeq: 0,
      initSeq: 0,
      currentView: 'field',
    }))
  },

  retryMapInit: () => {
    set((state) => ({
      initSeq: state.initSeq + 1,
    }))
  },

  setCurrentView: (view) => {
    set({ currentView: view })
  },
}))

/**
 * Cached config access to avoid import-time failures.
 * Lazy-loaded on first access to decouple from module load time.
 */
let cachedConfig: { tileUrl: string } | null = null
let configPromise: Promise<{ tileUrl: string }> | null = null

function getConfig(): { tileUrl: string } | null {
  if (!cachedConfig && !configPromise) {
    configPromise = import('@/services/api/config').then((module) => {
      cachedConfig = module.config
      return module.config
    })
  }

  return cachedConfig
}

// Pre-load config to avoid async issues in synchronous selectors
// This starts the import but doesn't block module initialization
import('@/services/api/config').then((module) => {
  cachedConfig = module.config
})

/**
 * Selector function to derive raster URL from selected field.
 * Returns undefined if no field is selected.
 * Note: Prefers `detailedField` over `selectedSource` when available for most complete data.
 * Uses lazy import to avoid import-time failures from config access.
 *
 * Recommended usage:
 * ```tsx
 * const rasterUrl = useDashboardStore(selectRasterUrl)
 * ```
 * Leveraging the selector prevents React rerenders when unrelated store properties change.
 */
export const selectRasterUrl = (state: DashboardStore): string | undefined => {
  const fieldId = state.detailedField?.id ?? state.selectedSource?.id
  if (!fieldId) {
    return undefined
  }
  
  const config = getConfig()
  if (!config) {
    return undefined
  }

  return config.tileUrl.replace('{source_id}', fieldId)
}

/**
 * Selector function to get bounds from selected field.
 * Returns undefined if no field is selected or field has no bounds.
 * Note: Prefers `detailedField` over `selectedSource` when available for most complete data.
 *
 * Pair with memoization in components when additional validation is required to avoid repeated work.
 */
export const selectBounds = (
  state: DashboardStore
): [number, number, number, number] | undefined => {
  return state.detailedField?.bounds ?? state.selectedSource?.bounds
}

/**
 * Selector function to get minimum zoom from selected field.
 * Returns undefined if no field is selected or field has no minzoom.
 *
 * Combine with `useMemo` in consumers to provide sensible fallbacks.
 */
export const selectRasterMinZoom = (state: DashboardStore): number | undefined => {
  return state.selectedSource?.minzoom
}

/**
 * Selector function to get maximum zoom from selected field.
 * Returns undefined if no field is selected or field has no maxzoom.
 *
 * Use in tandem with `selectRasterMinZoom` to keep zoom constraints scoped to the selected field.
 */
export const selectRasterMaxZoom = (state: DashboardStore): number | undefined => {
  return state.selectedSource?.maxzoom
}

/**
 * Selector function to expose treatment blocks for the currently selected field.
 * Returns undefined when no field is selected to help consumers guard against null access.
 * Note: Prefers `detailedField` over `selectedSource` when available for most complete data.
 *
 * Consumers should memoize derived GeoJSON structures to avoid re-computation on every render.
 */
export const selectTreatmentBlocks = (
  state: DashboardStore
): TreatmentBlock[] | undefined => {
  if (state.detailedField?.treatmentBlocks) {
    return state.detailedField.treatmentBlocks
  }
  
  if (!state.selectedSource) {
    return undefined
  }

  return state.selectedSource.treatmentBlocks
}

/**
 * Selector function to expose field metadata for the currently selected field.
 * Returns undefined when no field is selected, keeping downstream logic type-safe.
 * Note: Prefers `detailedField` over `selectedSource` when available for most complete data.
 *
 * Pair this with `useMemo` in components when calculating derived metrics (acreage formatting, etc.).
 */
export const selectFieldMetadata = (state: DashboardStore): FieldMetadata | undefined => {
  return state.detailedField?.fieldMetadata ?? state.selectedSource?.fieldMetadata
}

/**
 * Selector function to get the full field data with zones.
 * Returns null when no detailed field is loaded.
 * 
 * This selector provides access to the complete Field object with zones,
 * which is loaded on-demand via `useFieldDetailsQuery()`.
 */
export const selectDetailedField = (state: DashboardStore): Field | null => {
  return state.detailedField
}

/**
 * Selector function to check if detailed field data is loaded.
 * Returns true when `detailedField` is available, false otherwise.
 * 
 * This is a convenience selector for components that need to know if zones
 * have been loaded for the currently selected field.
 */
export const selectHasDetails = (state: DashboardStore): boolean => {
  return state.detailedField !== null
}

/**
 * Selector function to get the currently selected block ID.
 * Returns null when no block is selected.
 */
export const selectSelectedBlockId = (state: DashboardStore): number | null => {
  return state.selectedBlockId
}

/**
 * Selector function to get the currently selected treatment block.
 * Returns undefined when no block is selected or no field is selected.
 * Note: Prefers `detailedField.treatmentBlocks` over `selectedSource.treatmentBlocks` when available.
 */
export const selectSelectedBlock = (state: DashboardStore): TreatmentBlock | undefined => {
  if (!state.selectedSource || state.selectedBlockId === null) {
    return undefined
  }

  // Prefer blocks from detailedField when available
  const blocks = state.detailedField?.treatmentBlocks ?? state.selectedSource.treatmentBlocks
  if (!blocks || blocks.length === 0) {
    return undefined
  }

  return blocks.find((block) => block.block_id === state.selectedBlockId)
}

/**
 * Selector function to get the currently active dashboard view when a field is selected.
 * Defaults to 'field' whenever the selected source changes or is cleared.
 */
export const selectCurrentView = (state: DashboardStore): 'field' | 'jobCreation' => {
  return state.currentView
}

/**
 * Selector function to get aggregate bounds from all fields.
 * Returns undefined if no aggregate bounds are set.
 * Used for default map view when no field is selected.
 */
