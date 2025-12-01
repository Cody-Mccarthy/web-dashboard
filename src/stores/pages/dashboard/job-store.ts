import { create } from 'zustand'
import type { Job, Pass, RobotModel } from '@/types/domain/job'
import type { GeoFeatureCollection, GeoPolygon } from '@/types/api/fields'
import type { GeoJSON } from 'geojson'
import { calculatePolygonArea } from '@/lib/map/geometry'
import { config } from '@/services/api/config'

export interface SaveJobResult {
  success: boolean
  error?: string
}

interface JobMetadata {
  pass_count: number
  row_count: number
  acres: number
}

interface JobStore {
  selectedRobotModel: RobotModel | null
  activeSelection: string[]
  passes: Pass[]
  currentFieldId: string | null
  editingPassIndex: number | null
  /**
   * Cached grouped row geometries generated after robot model selection.
   * This avoids redundant recomputation in map layers.
   */
  groupedGeometries: GeoFeatureCollection<GeoPolygon> | null
  /**
   * Pre-computed metadata derived from the current `passes` array.
   * This is kept in sync by pass-mutating actions so selectors and
   * save routines do not need to recompute aggregates.
   */
  jobMetadata: JobMetadata
  /**
   * Cached pending points array derived from all passes.
   * This ensures the selector returns a stable reference unless passes actually change.
   */
  cachedPendingPoints: GeoJSON.Feature<GeoJSON.Point>[]
  setRobotModel: (model: RobotModel | null) => void
  addToSelection: (rowIds: string | string[]) => void
  removeFromSelection: (rowIds: string | string[]) => void
  clearSelection: () => void
  createPass: (pass: Pass) => void
  deletePass: (index: number) => void
  reorderPasses: (fromIndex: number, toIndex: number) => void
  updatePass: (index: number, pass: Pass) => void
  setEditingPassIndex: (index: number | null) => void
  setGroupedGeometries: (geometries: GeoFeatureCollection<GeoPolygon> | null) => void
  /**
   * Persist the current job to `localStorage` and reset the store when successful.
   *
   * **API Integration Note:**
   * When `config.enableJobApi` is `true`, the job should be submitted to the backend
   * API using the `useCreateJobMutation` hook from the UI component (e.g., JobCreationView).
   * This store action should be called AFTER successful API submission for localStorage
   * backup and JSON file download. The store's `saveJob` is kept for localStorage backup
   * and JSON download as fallback mechanisms.
   *
   * When `config.enableJobApi` is `false` (default), this action handles the complete
   * save flow including localStorage persistence and JSON file download.
   *
   * Returns a `SaveJobResult` object indicating whether the save succeeded and,
   * when it fails, a human-readable error message describing the reason.
   */
  saveJob: () => SaveJobResult
  resetJob: () => void
  setCurrentFieldId: (fieldId: string | null) => void
}

const initialJobMetadata: JobMetadata = {
  pass_count: 0,
  row_count: 0,
  acres: 0,
}

const initialState: Omit<
  JobStore,
  | 'setRobotModel'
  | 'addToSelection'
  | 'removeFromSelection'
  | 'clearSelection'
  | 'createPass'
  | 'deletePass'
  | 'reorderPasses'
  | 'updatePass'
  | 'setEditingPassIndex'
  | 'setGroupedGeometries'
  | 'saveJob'
  | 'resetJob'
  | 'setCurrentFieldId'
> = {
  selectedRobotModel: null,
  activeSelection: [],
  passes: [],
  currentFieldId: null,
  editingPassIndex: null,
  groupedGeometries: null,
  jobMetadata: initialJobMetadata,
  cachedPendingPoints: [],
}

/**
 * Store for managing job creation workflow state on the Dashboard.
 *
 * This store tracks the selected robot model, active row selections, created passes,
 * and minimal job metadata such as the current field id. It is intentionally
 * decoupled from other dashboard state to keep job scheduling concerns isolated.
 *
 * Jobs are persisted explicitly via the `saveJob` action, which uses aggregate
 * metadata (pass count, row count, acres) derived from state and writes a `Job` payload to
 * `localStorage`. This explicit save flow gives the UI precise control over when
 * jobs are created rather than relying on automatic persistence middleware.
 */
export const useJobStore = create<JobStore>((set, get) => {
  /**
   * Derives pending points from all passes.
   * Returns a stable array reference that only changes when passes change.
   */
  const derivePendingPoints = (passes: Pass[]): GeoJSON.Feature<GeoJSON.Point>[] => {
    return passes.flatMap((pass) => pass.properties?.pendingPoints ?? [])
  }

  /**
   * Derives job metadata from the current passes array.
   * 
   * Acres are calculated from Polygon and MultiPolygon geometries, which represent coverage areas.
   * MultiLineString passes (cross-block connected paths) are excluded from acreage totals
   * since they represent paths rather than coverage areas.
   */
  const deriveJobMetadata = (passes: Pass[]): JobMetadata => {
    const pass_count = passes.length
    const row_count = passes.reduce(
      (acc, pass) => acc + (pass.properties?.rows?.length ?? 0),
      0
    )

    const acres = passes.reduce((total, pass) => {
      if (!pass.geometry) {
        return total
      }

      // Calculate acres from Polygon geometries (single-block coverage areas)
      if (pass.geometry.type === 'Polygon') {
        return total + calculatePolygonArea(pass.geometry)
      }

      // Calculate acres from MultiPolygon geometries (multi-block coverage areas)
      // Sum the area of all constituent polygons
      if (pass.geometry.type === 'MultiPolygon') {
        return total + pass.geometry.coordinates.reduce((sum, polyCoords) => {
          return sum + calculatePolygonArea({ type: 'Polygon', coordinates: polyCoords })
        }, 0)
      }

      // MultiLineString and other types don't contribute to acreage
      return total
    }, 0)

    return { pass_count, row_count, acres }
  }

  return {
    ...initialState,

    setRobotModel: (model) => {
      set({ selectedRobotModel: model })
    },

    addToSelection: (rowIds) => {
      const idsToAdd = Array.isArray(rowIds) ? rowIds : [rowIds]
      set((state) => {
        // Use a Set to ensure uniqueness when merging existing and new row IDs.
        const merged = new Set([...state.activeSelection, ...idsToAdd])
        return {
          activeSelection: Array.from(merged),
        }
      })
    },

    removeFromSelection: (rowIds) => {
      const idsToRemove = new Set(Array.isArray(rowIds) ? rowIds : [rowIds])
      set((state) => ({
        activeSelection: state.activeSelection.filter(
          (id) => !idsToRemove.has(id)
        ),
      }))
    },

    clearSelection: () => {
      set({ activeSelection: [] })
    },

    createPass: (pass) => {
      set((state) => {
        const passes = [...state.passes, pass]
        return {
          passes,
          jobMetadata: deriveJobMetadata(passes),
          cachedPendingPoints: derivePendingPoints(passes),
          // Clear selection after creating a pass so the UI can start a new grouping.
          activeSelection: [],
        }
      })
    },

    deletePass: (index) => {
      set((state) => {
        const passes = state.passes.filter((_, i) => i !== index)
        let nextEditingPassIndex = state.editingPassIndex

        if (nextEditingPassIndex !== null) {
          if (index === nextEditingPassIndex) {
            // If the deleted pass was being edited, clear the editing index.
            nextEditingPassIndex = null
          } else if (index < nextEditingPassIndex) {
            // When a pass before the edited one is removed, shift the index left.
            nextEditingPassIndex = nextEditingPassIndex - 1
          }
        }

        return {
          passes,
          jobMetadata: deriveJobMetadata(passes),
          cachedPendingPoints: derivePendingPoints(passes),
          editingPassIndex: nextEditingPassIndex,
        }
      })
    },

    reorderPasses: (fromIndex, toIndex) => {
      set((state) => {
        if (
          fromIndex === toIndex ||
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= state.passes.length ||
          toIndex >= state.passes.length
        ) {
          return state
        }

        const passes = [...state.passes]
        // Remove the pass at `fromIndex` and insert it at `toIndex`.
        const [moved] = passes.splice(fromIndex, 1)
        passes.splice(toIndex, 0, moved)

        let nextEditingPassIndex = state.editingPassIndex

        if (nextEditingPassIndex !== null) {
          if (nextEditingPassIndex === fromIndex) {
            // The pass being edited is the one that moved; follow it to the new index.
            nextEditingPassIndex = toIndex
          } else if (fromIndex < toIndex) {
            // Moving a pass down the list.
            if (nextEditingPassIndex > fromIndex && nextEditingPassIndex <= toIndex) {
              // Edited pass is between from and to; it shifts up by one.
              nextEditingPassIndex = nextEditingPassIndex - 1
            }
          } else if (fromIndex > toIndex) {
            // Moving a pass up the list.
            if (nextEditingPassIndex >= toIndex && nextEditingPassIndex < fromIndex) {
              // Edited pass is between to and from; it shifts down by one.
              nextEditingPassIndex = nextEditingPassIndex + 1
            }
          }
        }

        return {
          passes,
          jobMetadata: deriveJobMetadata(passes),
          cachedPendingPoints: derivePendingPoints(passes),
          editingPassIndex: nextEditingPassIndex,
        }
      })
    },

    updatePass: (index, pass) => {
      set((state) => {
        if (index < 0 || index >= state.passes.length) {
          return state
        }

        const passes = [...state.passes]
        passes[index] = pass

        return {
          passes,
          jobMetadata: deriveJobMetadata(passes),
          cachedPendingPoints: derivePendingPoints(passes),
        }
      })
    },

    setEditingPassIndex: (index) => {
      set((state) => {
        if (index === null) {
          // Exiting edit mode: clear active selection
          return { editingPassIndex: null, activeSelection: [] }
        } else {
          // Entering edit mode: populate active selection with pass rows
          const pass = state.passes[index]
          const rows = pass?.properties?.rows ?? []
          return { editingPassIndex: index, activeSelection: rows }
        }
      })
    },

    setGroupedGeometries: (geometries) => {
      set({ groupedGeometries: geometries })
    },

    saveJob: () => {
      const { passes, currentFieldId, jobMetadata } = get()
      const fieldId = currentFieldId

      if (passes.length === 0) {
        return { success: false, error: 'No passes created' }
      }

      if (!fieldId) {
        return { success: false, error: 'No field selected' }
      }

      const job: Job = {
        metadata: {
          field_id: fieldId,
          pass_count: jobMetadata.pass_count,
          row_count: jobMetadata.row_count,
          acres: jobMetadata.acres,
        },
        passes: {
          type: 'FeatureCollection',
          features: passes,
        },
      }

      const storageKey = `job-${fieldId}-${Date.now()}`
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(job))
      } catch {
        return { success: false, error: 'Failed to save job to storage' }
      }

      // Download job as JSON file
      try {
        const jsonString = JSON.stringify(job, null, 2)
        const blob = new Blob([jsonString], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
        const filename = `job-${fieldId}-${timestamp}.json`
        
        const link = document.createElement('a')
        link.href = url
        link.download = filename
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
      } catch (error) {
        // Log error but don't fail the save operation
        if (import.meta.env.DEV) {
          console.error('[saveJob] Failed to download job file:', error)
        }
      }

      // Reset store after successful save to prepare for the next job.
      get().resetJob()

      return { success: true }
    },

    resetJob: () => {
      set({ ...initialState, groupedGeometries: null, cachedPendingPoints: [] })
    },

    setCurrentFieldId: (fieldId) => {
      set({ currentFieldId: fieldId })
    },
  }
})

/**
 * Selector function to get the currently selected robot model for the job.
 * Returns null when no model has been chosen.
 */
export const selectRobotModel = (state: JobStore): RobotModel | null => {
  return state.selectedRobotModel
}

/**
 * Selector function to get the active row selection for the current job.
 * Returns an empty array when no rows are selected.
 */
export const selectActiveSelection = (state: JobStore): string[] => {
  return state.activeSelection
}

/**
 * Selector function to get all passes created for the current job.
 */
export const selectPasses = (state: JobStore): Pass[] => {
  return state.passes
}

/**
 * Selector function to get the pass currently being edited, if any.
 * Returns `undefined` when no pass is in edit mode or the index is out of bounds.
 */
export const selectEditingPass = (state: JobStore): Pass | undefined => {
  if (state.editingPassIndex === null) {
    return undefined
  }

  return state.passes[state.editingPassIndex] ?? undefined
}

/**
 * Selector function to get the number of passes created for the current job.
 */
export const selectPassCount = (state: JobStore): number => {
  return state.passes.length
}

/**
 * Selector function to get the current field ID associated with the job.
 * Returns null when no field is associated yet.
 */
export const selectCurrentFieldId = (state: JobStore): string | null => {
  return state.currentFieldId
}

/**
 * Selector function to get the index of the pass currently being edited.
 * Returns null when no pass is in edit mode.
 */
export const selectEditingPassIndex = (state: JobStore): number | null => {
  return state.editingPassIndex
}

/**
 * Selector function to determine whether any pass is currently being edited.
 */
export const selectIsEditingPass = (state: JobStore): boolean => {
  return state.editingPassIndex !== null
}

/**
 * Selector function to get the count of actively selected rows for the job.
 */
export const selectActiveSelectionCount = (state: JobStore): number => {
  return state.activeSelection.length
}

/**
 * Selector function to get the derived job metadata (pass_count, row_count, acres)
 * for the current job.
 */
export const selectJobMetadata = (state: JobStore): JobMetadata => {
  return state.jobMetadata
}

/**
 * Selector function to get a lightweight summary of the current job metadata.
 * This mirrors `jobMetadata` but provides a stable shape for UI consumers.
 */
export const selectJobSummary = (state: JobStore): JobMetadata => {
  return state.jobMetadata
}

/**
 * Selector function to get the cached grouped row geometries for the current job.
 * Returns null when no grouped geometries have been generated yet.
 */
export const selectGroupedGeometries = (state: JobStore): GeoFeatureCollection<GeoPolygon> | null => {
  return state.groupedGeometries
}

/**
 * Selector function to extract all pending points across all passes for map rendering.
 * Returns an array of Point features representing unconnected polygon ends requiring manual connection.
 * Returns a stable reference from cachedPendingPoints to prevent infinite re-render loops.
 */
export const selectPendingPoints = (state: JobStore): GeoJSON.Feature<GeoJSON.Point>[] => {
  return state.cachedPendingPoints
}

/**
 * Selector to check if job API is enabled.
 * Returns true if jobs should be submitted to the backend API.
 * 
 * @returns True if `config.enableJobApi` is enabled, false otherwise
 * 
 * @example
 * ```typescript
 * const isApiEnabled = selectIsJobApiEnabled()
 * if (isApiEnabled) {
 *   // Use useCreateJobMutation hook
 * } else {
 *   // Use localStorage saveJob
 * }
 * ```
 */
export const selectIsJobApiEnabled = (): boolean => {
  return config.enableJobApi
}


