import { useEffect } from 'react'
import type React from 'react'
import type { Map as MapboxMap } from 'mapbox-gl'
import { useJobStore, selectActiveSelection } from '@/stores/pages/dashboard/job-store'

export interface MapRowSelectionOptions {
  /** Enable/disable the click handler. Defaults to true. */
  enabled?: boolean
  /** Cursor style when hovering over grouped rows. Defaults to 'pointer'. */
  cursor?: 'pointer' | 'default' | 'grab' | 'crosshair'
}

/**
 * Hook to handle row group selection on a grouped rows layer.
 *
 * Adds click and hover listeners to the specified layer, extracts the row IDs
 * from feature properties, and toggles them in the job store's active selection.
 *
 * @param mapRef - Reference to the Mapbox map instance
 * @param layerId - Layer ID to listen for clicks (e.g., 'grouped-rows-fill')
 * @param options - Configuration options
 */
export function useMapRowSelection(
  mapRef: React.RefObject<MapboxMap | null>,
  layerId: string,
  options: MapRowSelectionOptions = {}
): void {
  const { enabled = true, cursor = 'pointer' } = options

  useEffect(() => {
    const map = mapRef.current
    if (!map || !enabled || !layerId) {
      return
    }

    const setupClickHandler = () => {
      if (!map.getLayer(layerId)) {
        if (import.meta.env.DEV) {
          console.warn(`[useMapRowSelection] Layer "${layerId}" not found`)
        }
        return null
      }

      const handleMouseEnter = () => {
        map.getCanvas().style.cursor = cursor
      }

      const handleMouseLeave = () => {
        map.getCanvas().style.cursor = ''
      }

      const handleClick = (e: mapboxgl.MapLayerMouseEvent) => {
        const feature = e.features?.[0]
        if (!feature) {
          return
        }

        const rawRows = (feature.properties as any)?.rows as unknown
        let rows: string[] = []

        // Handle both stringified and native array formats
        if (typeof rawRows === 'string') {
          try {
            const parsed = JSON.parse(rawRows)
            if (Array.isArray(parsed)) {
              rows = parsed
            } else {
              if (import.meta.env.DEV) {
                console.warn('[useMapRowSelection] Parsed rows is not an array:', parsed)
              }
              return
            }
          } catch (e) {
            if (import.meta.env.DEV) {
              console.warn('[useMapRowSelection] Failed to parse rows string:', rawRows, e)
            }
            return
          }
        } else if (Array.isArray(rawRows)) {
          rows = rawRows
        } else {
          if (import.meta.env.DEV) {
            console.warn('[useMapRowSelection] Feature rows property is neither string nor array:', feature.properties)
          }
          return
        }

        // Continue with existing validation...
        if (rows.length === 0) {
          if (import.meta.env.DEV) {
            console.warn('[useMapRowSelection] Feature rows array is empty:', feature.properties)
          }
          return
        }

        const rowIds = rows.filter((rowId): rowId is string => typeof rowId === 'string')

        if (rowIds.length === 0) {
          if (import.meta.env.DEV) {
            console.warn(
              '[useMapRowSelection] Feature rows property did not contain string row IDs:',
              rows
            )
          }
          return
        }

        const state = useJobStore.getState()
        const activeSelection = selectActiveSelection(state)
        const selectionSet = new Set(activeSelection)

        const allSelected = rowIds.every((rowId) => selectionSet.has(rowId))

        if (allSelected) {
          state.removeFromSelection(rowIds)
          if (import.meta.env.DEV) {
            console.info('[useMapRowSelection] Deselected row group', { rowIds })
          }
        } else {
          state.addToSelection(rowIds)
          if (import.meta.env.DEV) {
            console.info('[useMapRowSelection] Selected row group', { rowIds })
          }
        }
      }

      map.on('mouseenter', layerId, handleMouseEnter)
      map.on('mouseleave', layerId, handleMouseLeave)
      map.on('click', layerId, handleClick)

      return () => {
        if (!map || !map.getStyle()) {
          return
        }

        map.off('mouseenter', layerId, handleMouseEnter)
        map.off('mouseleave', layerId, handleMouseLeave)
        map.off('click', layerId, handleClick)
      }
    }

    if (!map.isStyleLoaded()) {
      let timeoutId: ReturnType<typeof setTimeout> | null = null

      const onStyleLoad = () => {
        if (timeoutId !== null) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
        const cleanup = setupClickHandler()
        if (!cleanup) {
          map.off('style.load', onStyleLoad)
          return
        }
        map.off('style.load', onStyleLoad)
      }

      map.on('style.load', onStyleLoad)

      timeoutId = setTimeout(() => {
        map.off('style.load', onStyleLoad)
        setupClickHandler()
      }, 500)

      return () => {
        map.off('style.load', onStyleLoad)
        if (timeoutId !== null) {
          clearTimeout(timeoutId)
        }
        if (map.getCanvas()) {
          map.getCanvas().style.cursor = ''
        }
      }
    }

    const cleanup = setupClickHandler()

    return () => {
      cleanup?.()
      if (map.getCanvas()) {
        map.getCanvas().style.cursor = ''
      }
    }
  }, [mapRef, layerId, enabled, cursor])
}




