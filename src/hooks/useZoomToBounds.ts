import { useEffect } from 'react'
import type React from 'react'
import type { Map as MapboxMap } from 'mapbox-gl'

export interface ZoomToBoundsOptions {
  /** Use flyTo animation instead of fitBounds. Defaults to true. */
  fly?: boolean
  /** Padding in pixels around the bounds. Defaults to 40. */
  padding?: number
  /** Maximum zoom level. Defaults to 21. */
  maxZoom?: number
  /** Enable/disable the hook. Defaults to true. */
  enabled?: boolean
}

/**
 * Hook to zoom the map to specified bounds with optional animation.
 * 
 * Watches for bounds changes and animates the camera to fit the bounds.
 * Handles map readiness and style loading automatically.
 * 
 * @param mapRef - Reference to the Mapbox map instance
 * @param bounds - Bounding box as [west, south, east, north] or null to disable
 * @param options - Configuration options for zoom behavior
 * 
 * @example
 * ```tsx
 * const mapRef = useRef<MapboxMap>(null)
 * const bounds: [number, number, number, number] = [-120.5, 34.9, -120.4, 35.0]
 * 
 * useZoomToBounds(mapRef, bounds, { fly: true, padding: 40 })
 * ```
 */
export function useZoomToBounds(
  mapRef: React.RefObject<MapboxMap | null>,
  bounds: [number, number, number, number] | null,
  options: ZoomToBoundsOptions = {}
): void {
  const {
    fly = true,
    padding = 40,
    maxZoom = 21,
    enabled = true,
  } = options

  useEffect(() => {
    const map = mapRef.current
    if (!map || !enabled || !bounds) {
      return
    }

    // Validate bounds
    const boundsValid =
      Array.isArray(bounds) &&
      bounds.length === 4 &&
      bounds.every((value) => Number.isFinite(value))

    if (!boundsValid) {
      if (import.meta.env.DEV) {
        console.warn('[useZoomToBounds] Invalid bounds format:', bounds)
      }
      return
    }

    const boundsOrdered = bounds[0] < bounds[2] && bounds[1] < bounds[3]
    if (!boundsOrdered) {
      if (import.meta.env.DEV) {
        console.warn('[useZoomToBounds] Invalid bounds ordering:', {
          west: bounds[0],
          south: bounds[1],
          east: bounds[2],
          north: bounds[3],
        })
      }
      return
    }

    const ensuredBounds = bounds as [number, number, number, number]

    const zoomToBounds = () => {
      try {
        if (fly) {
          // Try to use cameraForBounds for optimal camera calculation
          const camera = map.cameraForBounds(
            [
              [ensuredBounds[0], ensuredBounds[1]],
              [ensuredBounds[2], ensuredBounds[3]],
            ],
            { padding, maxZoom }
          )

          if (camera && camera.center && camera.zoom !== undefined) {
            map.flyTo({
              center: camera.center,
              zoom: camera.zoom,
              speed: 1.2,
              curve: 1.42,
              essential: true,
            })
          } else {
            // Fallback: calculate center and zoom manually
            const centerX = (ensuredBounds[0] + ensuredBounds[2]) / 2
            const centerY = (ensuredBounds[1] + ensuredBounds[3]) / 2
            const width = ensuredBounds[2] - ensuredBounds[0]
            const height = ensuredBounds[3] - ensuredBounds[1]
            const zoom = Math.min(
              Math.floor(Math.log2(360 / Math.max(width, height))) + 1,
              maxZoom
            )

            map.flyTo({
              center: [centerX, centerY],
              zoom,
              speed: 1.2,
              curve: 1.42,
              essential: true,
            })
          }
        } else {
          // Use fitBounds for instant positioning
          map.fitBounds(
            [
              [ensuredBounds[0], ensuredBounds[1]],
              [ensuredBounds[2], ensuredBounds[3]],
            ],
            { padding, maxZoom }
          )
        }
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error('[useZoomToBounds] Error zooming to bounds:', error)
        }
      }
    }

    // Wait for style to load before zooming
    if (map.isStyleLoaded()) {
      zoomToBounds()
    } else {
      let timeoutId: ReturnType<typeof setTimeout> | null = null

      const onLoad = () => {
        if (timeoutId !== null) {
          clearTimeout(timeoutId)
          timeoutId = null
        }
        zoomToBounds()
        map.off('style.load', onLoad)
      }

      map.on('style.load', onLoad)

      timeoutId = setTimeout(() => {
        map.off('style.load', onLoad)
        zoomToBounds()
      }, 500)

      return () => {
        map.off('style.load', onLoad)
        if (timeoutId !== null) {
          clearTimeout(timeoutId)
        }
      }
    }
  }, [
    mapRef,
    bounds ? bounds.join(',') : '', // Serialize bounds to detect changes
    fly,
    padding,
    maxZoom,
    enabled,
  ])
}

