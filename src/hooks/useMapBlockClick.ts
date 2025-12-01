import { useEffect } from 'react'
import type React from 'react'
import type { Map as MapboxMap, MapboxGeoJSONFeature } from 'mapbox-gl'

export interface MapBlockClickOptions {
  /** Enable/disable the click handler. Defaults to true. */
  enabled?: boolean
  /** Cursor style when hovering over blocks. Defaults to 'pointer'. */
  cursor?: 'pointer' | 'default' | 'grab' | 'crosshair'
}

/**
 * Hook to handle click events on map block layers.
 * 
 * Adds a click listener to the specified layer and extracts block ID from
 * feature properties. Handles map readiness and cleanup automatically.
 * 
 * @param mapRef - Reference to the Mapbox map instance
 * @param layerId - Layer ID to listen for clicks (e.g., 'block-boundaries')
 * @param onBlockClick - Callback invoked when a block is clicked
 * @param options - Configuration options
 * 
 * @example
 * ```tsx
 * const mapRef = useRef<MapboxMap>(null)
 * 
 * useMapBlockClick(
 *   mapRef,
 *   'block-boundaries',
 *   (blockId, feature) => {
 *     console.log('Block clicked:', blockId)
 *     setSelectedBlockId(blockId)
 *   }
 * )
 * ```
 */
export function useMapBlockClick(
  mapRef: React.RefObject<MapboxMap | null>,
  layerId: string,
  onBlockClick: (blockId: number, feature: MapboxGeoJSONFeature) => void,
  options: MapBlockClickOptions = {}
): void {
  const { enabled = true, cursor = 'pointer' } = options

  useEffect(() => {
    const map = mapRef.current
    if (!map || !enabled || !layerId) {
      return
    }

    const setupClickHandler = () => {
      // Check if layer exists
      if (!map.getLayer(layerId)) {
        if (import.meta.env.DEV) {
          console.warn(`[useMapBlockClick] Layer "${layerId}" not found`)
        }
        return null
      }

      // Set cursor style on hover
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

        // Extract blockId from feature properties
        const blockId = feature.properties?.blockId
        if (typeof blockId === 'number') {
          onBlockClick(blockId, feature)
        } else if (import.meta.env.DEV) {
          console.warn('[useMapBlockClick] Feature missing blockId property:', feature.properties)
        }
      }

      // Add event listeners
      map.on('mouseenter', layerId, handleMouseEnter)
      map.on('mouseleave', layerId, handleMouseLeave)
      map.on('click', layerId, handleClick)

      return () => {
        map.off('mouseenter', layerId, handleMouseEnter)
        map.off('mouseleave', layerId, handleMouseLeave)
        map.off('click', layerId, handleClick)
      }
    }

    // Wait for style to load before adding listeners
    if (!map.isStyleLoaded()) {
      let timeoutId: ReturnType<typeof setTimeout> | null = null

      const onStyleLoad = () => {
        if (timeoutId !== null) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
        setupClickHandler()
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
        // Reset cursor on cleanup
        if (map.getCanvas()) {
          map.getCanvas().style.cursor = ''
        }
      }
    }

    // Style already loaded, set up immediately
    const cleanup = setupClickHandler()

    return () => {
      cleanup?.()
      // Reset cursor on cleanup
      if (map.getCanvas()) {
        map.getCanvas().style.cursor = ''
      }
    }
  }, [mapRef, layerId, onBlockClick, enabled, cursor])
}

