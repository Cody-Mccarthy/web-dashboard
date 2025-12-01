import { useEffect } from 'react'
import type React from 'react'
import type { Map as MapboxMap } from 'mapbox-gl'

export interface MapLayerHighlightOptions {
  /** Enable/disable highlighting. Defaults to true. */
  enabled?: boolean
  /** Property name to filter by. Defaults to 'blockId'. */
  filterProperty?: string
  /** Add a separate highlight layer with visual emphasis. Defaults to false. */
  addHighlightLayer?: boolean
  /** Highlight layer styling options */
  highlightStyle?: {
    /** Color for highlight layer. Defaults to '#FFD700' (gold). */
    color?: string
    /** Width for highlight layer. Defaults to 3. */
    width?: number
    /** Opacity for highlight layer. Defaults to 1. */
    opacity?: number
  }
}

const DEFAULT_HIGHLIGHT_LAYER_ID_SUFFIX = '-highlight'

/**
 * Hook to highlight/filter map layer features by a specific ID.
 * 
 * Filters the layer to show only features matching the provided ID,
 * optionally adding a visual highlight layer for emphasis.
 * Handles map readiness, layer existence, and cleanup automatically.
 * 
 * @param mapRef - Reference to the Mapbox map instance
 * @param layerId - Layer ID to filter/highlight (e.g., 'row-lines')
 * @param featureId - ID of the feature to highlight, or null to clear highlighting
 * @param options - Configuration options
 * 
 * @example
 * ```tsx
 * const mapRef = useRef<MapboxMap>(null)
 * const selectedBlockId = 123
 * 
 * useMapLayerHighlight(
 *   mapRef,
 *   'row-lines',
 *   selectedBlockId,
 *   { filterProperty: 'blockId', addHighlightLayer: true }
 * )
 * ```
 */
export function useMapLayerHighlight(
  mapRef: React.RefObject<MapboxMap | null>,
  layerId: string,
  featureId: number | null,
  options: MapLayerHighlightOptions = {}
): void {
  const {
    enabled = true,
    filterProperty = 'blockId',
  } = options

  const highlightLayerId = `${layerId}${DEFAULT_HIGHLIGHT_LAYER_ID_SUFFIX}`

  useEffect(() => {
    const map = mapRef.current
    if (!map || !enabled || !layerId) {
      return
    }

    // Wait for style to load before manipulating layers
    if (!map.isStyleLoaded()) {
      const onStyleLoad = () => {
        applyHighlight()
        map.off('style.load', onStyleLoad)
      }
      map.on('style.load', onStyleLoad)
      return () => {
        map.off('style.load', onStyleLoad)
      }
    }

    const applyHighlight = () => {
      // Check if base layer exists
      const baseLayer = map.getLayer(layerId)
      if (!baseLayer) {
        if (import.meta.env.DEV) {
          console.warn(`[useMapLayerHighlight] Layer "${layerId}" not found`)
        }
        return
      }

      // Get the source ID from the base layer
      const sourceId = (baseLayer as mapboxgl.Layer).source
      if (typeof sourceId !== 'string') {
        if (import.meta.env.DEV) {
          console.warn(`[useMapLayerHighlight] Layer "${layerId}" has invalid source`)
        }
        return
      }

      // Clear any existing filter to show all rows
      map.setFilter(layerId, null)

      // Determine layer type to apply appropriate styling
      const baseLayerType = (baseLayer as mapboxgl.Layer).type
      const isLineLayer = baseLayerType === 'line'
      const isFillLayer = baseLayerType === 'fill'

      // Apply conditional styling: selected block's features are fully opaque and higher contrast, others are much more reduced
      if (featureId !== null) {
        if (isLineLayer) {
          // Line layer styling (row geometries)
          map.setPaintProperty(layerId, 'line-opacity', [
            'case',
            ['==', ['get', filterProperty], featureId],
            1.0, // Selected block's rows at full opacity
            0.1, // All other rows at very reduced opacity (much more visible difference)
          ])
          
          map.setPaintProperty(layerId, 'line-width', [
            'case',
            ['==', ['get', filterProperty], featureId],
            3.0, // Selected block's rows thicker
            1.6, // All other rows at normal width
          ])
          
          map.setPaintProperty(layerId, 'line-color', [
            'case',
            ['==', ['get', filterProperty], featureId],
            '#000000', // Selected block's rows in black (high contrast)
            '#111827', // All other rows at original color
          ])
        } else if (isFillLayer) {
          // Fill layer styling (block boundaries)
          map.setPaintProperty(layerId, 'fill-opacity', [
            'case',
            ['==', ['get', filterProperty], featureId],
            0.6, // Selected block's fill at higher opacity
            0.15, // All other blocks at very reduced opacity
          ])
          
          map.setPaintProperty(layerId, 'fill-outline-color', [
            'case',
            ['==', ['get', filterProperty], featureId],
            '#FFFFFF', // Selected block's outline in white (high contrast)
            '#1f2937', // All other blocks at original outline color
          ])
          
          // Keep the fill color (already data-driven with coalesce), just adjust opacity and outline
        }
      } else {
        // No selection: restore normal styling for all features
        if (isLineLayer) {
          map.setPaintProperty(layerId, 'line-opacity', 0.9)
          map.setPaintProperty(layerId, 'line-width', 1.6)
          map.setPaintProperty(layerId, 'line-color', '#111827')
        } else if (isFillLayer) {
          map.setPaintProperty(layerId, 'fill-opacity', 0.32)
          map.setPaintProperty(layerId, 'fill-outline-color', '#1f2937')
          map.setPaintProperty(layerId, 'fill-color', ['coalesce', ['get', 'color'], '#3b82f6'])
        }
      }

      // For fill layers, add a separate line layer for visible white border on selected block
      if (isFillLayer && featureId !== null) {
        // Verify source exists
        if (!map.getSource(sourceId)) {
          if (import.meta.env.DEV) {
            console.warn(`[useMapLayerHighlight] Source "${sourceId}" not found`)
          }
          return
        }

        const existingBorderLayer = map.getLayer(highlightLayerId)
        
        if (!existingBorderLayer) {
          try {
            // Add a line layer for the white border - same structure as row geometries
            // Line layers can render polygon outlines from the same GeoJSON source
            // Insert after the fill layer (same pattern as row layer insertion)
            map.addLayer({
              id: highlightLayerId,
              type: 'line',
              source: sourceId,
              filter: ['==', ['get', filterProperty], featureId],
              layout: {
                'line-cap': 'round',
                'line-join': 'round',
              },
              paint: {
                'line-color': '#FFFFFF', // White border
                'line-width': 3,
                'line-opacity': 1.0,
              },
            }, layerId) // Insert after the fill layer (like row layer is inserted after block layer)
            
            if (import.meta.env.DEV) {
              console.info(`[useMapLayerHighlight] Added white border layer for block ${featureId}`)
            }
          } catch (error) {
            if (import.meta.env.DEV) {
              console.error('[useMapLayerHighlight] Error adding border layer:', error)
            }
          }
        } else {
          // Update filter if layer already exists
          map.setFilter(highlightLayerId, ['==', ['get', filterProperty], featureId])
          if (import.meta.env.DEV) {
            console.info(`[useMapLayerHighlight] Updated border layer filter for block ${featureId}`)
          }
        }
      } else {
        // Remove border layer if it exists and we're not using it
        const existingBorderLayer = map.getLayer(highlightLayerId)
        if (existingBorderLayer) {
          try {
            map.removeLayer(highlightLayerId)
            if (import.meta.env.DEV) {
              console.info(`[useMapLayerHighlight] Removed border layer`)
            }
          } catch (error) {
            if (import.meta.env.DEV) {
              console.error('[useMapLayerHighlight] Error removing border layer:', error)
            }
          }
        }
      }
    }

    applyHighlight()

    // Cleanup: restore normal opacity for all rows and remove highlight layer
    return () => {
      const map = mapRef.current
      if (!map || !map.getLayer(layerId)) {
        return
      }

      try {
        // Restore normal styling - check layer type first
        const layer = map.getLayer(layerId)
        if (layer) {
          const layerType = (layer as mapboxgl.Layer).type
          if (layerType === 'line') {
            map.setPaintProperty(layerId, 'line-opacity', 0.9)
            map.setPaintProperty(layerId, 'line-width', 1.6)
            map.setPaintProperty(layerId, 'line-color', '#111827')
          } else if (layerType === 'fill') {
            map.setPaintProperty(layerId, 'fill-opacity', 0.32)
            map.setPaintProperty(layerId, 'fill-outline-color', '#1f2937')
            map.setPaintProperty(layerId, 'fill-color', ['coalesce', ['get', 'color'], '#3b82f6'])
          }
        }

        // Remove highlight layer if it exists
        const highlightLayer = map.getLayer(highlightLayerId)
        if (highlightLayer) {
          map.removeLayer(highlightLayerId)
        }
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error('[useMapLayerHighlight] Error during cleanup:', error)
        }
      }
    }
  }, [mapRef, layerId, featureId, enabled, filterProperty, highlightLayerId])
}

