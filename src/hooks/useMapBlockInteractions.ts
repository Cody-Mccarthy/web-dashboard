import { useMemo } from 'react'
import type React from 'react'
import type { Map as MapboxMap, MapboxGeoJSONFeature } from 'mapbox-gl'
import { useMapBlockClick } from './useMapBlockClick'
import { useZoomToBounds, type ZoomToBoundsOptions } from './useZoomToBounds'
import { useMapLayerHighlight, type MapLayerHighlightOptions } from './useMapLayerHighlight'
import { calculateBounds } from '@/lib/map/geometry'
import type { TreatmentBlock } from '@/types/api/fields'

export interface MapBlockInteractionsOptions {
  /** Enable/disable all interactions. Defaults to true. */
  enabled?: boolean
  /** Block layer ID to listen for clicks. Defaults to 'block-boundaries'. */
  blockLayerId?: string
  /** Row layer ID to highlight. Defaults to 'row-lines'. */
  rowLayerId?: string
  /** Treatment blocks array to calculate bounds from. */
  treatmentBlocks?: TreatmentBlock[]
  /** Zoom options */
  zoomOptions?: ZoomToBoundsOptions
  /** Highlight options */
  highlightOptions?: MapLayerHighlightOptions
  /** Callback when a block is clicked. Receives blockId, feature, and calculated bounds. */
  onBlockClick?: (blockId: number, feature: MapboxGeoJSONFeature, bounds: [number, number, number, number] | null) => void
}

/**
 * Wrapper hook that combines block click handling, zooming, and highlighting.
 * 
 * Provides a single integration point for interactive block features:
 * - Listens for clicks on block layers
 * - Zooms to block bounds on click
 * - Highlights row geometries for selected block
 * - Handles all cleanup and map readiness automatically
 * 
 * @param mapRef - Reference to the Mapbox map instance
 * @param selectedBlockId - Currently selected block ID, or null to clear
 * @param options - Configuration options
 * 
 * @example
 * ```tsx
 * const mapRef = useRef<MapboxMap>(null)
 * const selectedBlockId = useDashboardStore(selectSelectedBlockId)
 * const treatmentBlocks = useDashboardStore(selectTreatmentBlocks)
 * 
 * useMapBlockInteractions(
 *   mapRef,
 *   selectedBlockId,
 *   {
 *     treatmentBlocks,
 *     onBlockClick: (blockId, feature, bounds) => {
 *       setSelectedBlockId(blockId)
 *     },
 *   }
 * )
 * ```
 */
export function useMapBlockInteractions(
  mapRef: React.RefObject<MapboxMap | null>,
  selectedBlockId: number | null,
  options: MapBlockInteractionsOptions = {}
): void {
  const {
    enabled = true,
    blockLayerId = 'block-boundaries',
    rowLayerId = 'row-lines',
    treatmentBlocks,
    zoomOptions = { fly: true, padding: 40, maxZoom: 21 },
    highlightOptions = { filterProperty: 'blockId' },
    onBlockClick,
  } = options

  // Calculate bounds for selected block
  const blockBounds = useMemo<[number, number, number, number] | null>(() => {
    if (selectedBlockId === null || !treatmentBlocks || treatmentBlocks.length === 0) {
      return null
    }

    const selectedBlock = treatmentBlocks.find((block) => block.block_id === selectedBlockId)
    if (!selectedBlock?.block_boundary?.geometry) {
      return null
    }

    return calculateBounds(selectedBlock.block_boundary.geometry)
  }, [selectedBlockId, treatmentBlocks])

  // Handle block clicks from map
  useMapBlockClick(
    mapRef,
    blockLayerId,
    (blockId, feature) => {
      // Calculate bounds from feature geometry if available
      let bounds: [number, number, number, number] | null = null
      
      if (feature.geometry && feature.geometry.type === 'Polygon') {
        bounds = calculateBounds(feature.geometry)
      } else {
        // Fallback: try to find bounds from treatmentBlocks
        const block = treatmentBlocks?.find((b) => b.block_id === blockId)
        if (block?.block_boundary?.geometry) {
          bounds = calculateBounds(block.block_boundary.geometry)
        }
      }

      // Call user-provided callback if available
      if (onBlockClick) {
        onBlockClick(blockId, feature, bounds)
      }
    },
    { enabled }
  )

  // Zoom to selected block bounds
  useZoomToBounds(mapRef, blockBounds, {
    ...zoomOptions,
    enabled: enabled && blockBounds !== null,
  })

  // Highlight row geometries for selected block (reduce opacity only)
  useMapLayerHighlight(
    mapRef,
    rowLayerId,
    selectedBlockId,
    {
      ...highlightOptions,
      enabled: enabled && selectedBlockId !== null,
    }
  )

  // Highlight block boundaries for selected block
  useMapLayerHighlight(
    mapRef,
    blockLayerId,
    selectedBlockId,
    {
      ...highlightOptions,
      enabled: enabled && selectedBlockId !== null,
    }
  )
}

