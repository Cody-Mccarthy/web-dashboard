import type { Polygon } from 'geojson'

const EARTH_RADIUS_METERS = 6378137 // Earth radius in meters
const SQUARE_METERS_TO_ACRES = 0.000247105 // Conversion factor

/**
 * Calculates the area of a GeoJSON polygon in acres using spherical geometry.
 * Uses the spherical excess formula for accurate geographic area calculation.
 * 
 * @param polygon - GeoJSON polygon geometry
 * @returns Area in acres, or 0 if polygon is invalid
 * 
 * @example
 * ```ts
 * const polygon: Polygon = {
 *   type: 'Polygon',
 *   coordinates: [[[-120.5, 34.9], [-120.4, 34.9], [-120.4, 35.0], [-120.5, 35.0], [-120.5, 34.9]]]
 * }
 * const acres = calculatePolygonArea(polygon)
 * ```
 */
export function calculatePolygonArea(polygon: Polygon): number {
  if (!polygon?.coordinates?.[0]) {
    return 0
  }

  const ring = polygon.coordinates[0] // Use outer ring
  if (ring.length < 3) {
    return 0
  }

  let area = 0
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1, lat1] = ring[i]
    const [lon2, lat2] = ring[i + 1]
    
    const lat1Rad = (lat1 * Math.PI) / 180
    const lat2Rad = (lat2 * Math.PI) / 180
    const deltaLon = ((lon2 - lon1) * Math.PI) / 180
    
    area += deltaLon * (2 + Math.sin(lat1Rad) + Math.sin(lat2Rad))
  }

  // Calculate area in square meters
  const areaSquareMeters = Math.abs(area * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS) / 2
  
  // Convert to acres
  return areaSquareMeters * SQUARE_METERS_TO_ACRES
}

/**
 * Calculates the bounding box of a GeoJSON polygon.
 * Returns bounds in [west, south, east, north] format (WGS84 degrees).
 * 
 * @param polygon - GeoJSON polygon geometry
 * @returns Bounding box as [west, south, east, north], or null if polygon is invalid
 * 
 * @example
 * ```ts
 * const bounds = calculateBounds(polygon)
 * // bounds = [-120.5, 34.9, -120.4, 35.0]
 * ```
 */
export function calculateBounds(polygon: Polygon): [number, number, number, number] | null {
  if (!polygon?.coordinates?.[0]) {
    return null
  }

  const ring = polygon.coordinates[0] // Use outer ring
  if (ring.length < 3) {
    return null
  }

  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity

  for (const [lon, lat] of ring) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      continue
    }
    minLon = Math.min(minLon, lon)
    minLat = Math.min(minLat, lat)
    maxLon = Math.max(maxLon, lon)
    maxLat = Math.max(maxLat, lat)
  }

  // Validate bounds
  if (minLon === Infinity || minLat === Infinity || maxLon === -Infinity || maxLat === -Infinity) {
    return null
  }

  // Ensure valid ordering
  if (minLon >= maxLon || minLat >= maxLat) {
    return null
  }

  return [minLon, minLat, maxLon, maxLat]
}

/**
 * Calculates the centroid of a GeoJSON polygon.
 * Returns the center point as [longitude, latitude].
 * 
 * @param polygon - GeoJSON polygon geometry
 * @returns Centroid as [longitude, latitude], or null if polygon is invalid
 * 
 * @example
 * ```ts
 * const centroid = getPolygonCentroid(polygon)
 * // centroid = [-120.45, 34.95]
 * ```
 */
export function getPolygonCentroid(polygon: Polygon): [number, number] | null {
  if (!polygon?.coordinates?.[0]) {
    return null
  }

  const ring = polygon.coordinates[0] // Use outer ring
  if (ring.length < 3) {
    return null
  }

  let sumLon = 0
  let sumLat = 0
  let count = 0

  for (const [lon, lat] of ring) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      continue
    }
    sumLon += lon
    sumLat += lat
    count++
  }

  if (count === 0) {
    return null
  }

  return [sumLon / count, sumLat / count]
}

