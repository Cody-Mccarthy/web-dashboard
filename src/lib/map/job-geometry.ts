import { distance, bearing, destination, lineIntersect, lineString, polygon as turfPolygon } from '@turf/turf'
import type {
  GeoFeature,
  GeoFeatureCollection,
  GeoPolygon,
  GeneralGeometry,
  TreatmentBlock,
} from '@/types/api/fields'

/**
 * Extracts all coordinate pairs from a GeoJSON geometry.
 *
 * Normalizes different geometry types into a flat array of `[longitude, latitude]` pairs
 * so callers can perform aggregate calculations (e.g. bounds, centroids) without
 * worrying about the nested coordinate structure.
 *
 * @param geometry - GeoJSON geometry of any supported type
 * @returns Array of `[longitude, latitude]` coordinate pairs
 *
 * @example
 * ```ts
 * const coords = extractCoordinatesFromGeometry(geometry)
 * // coords = [[-120.5, 34.9], [-120.4, 34.9], ...]
 * ```
 */
export function extractCoordinatesFromGeometry(geometry: GeneralGeometry): number[][] {
  switch (geometry.type) {
    case 'Point':
      return [geometry.coordinates]
    case 'LineString':
      return geometry.coordinates
    case 'Polygon':
      return geometry.coordinates.flat()
    case 'MultiPoint':
      return geometry.coordinates
    case 'MultiLineString':
      return geometry.coordinates.flat()
    case 'MultiPolygon':
      return geometry.coordinates.flat(2)
    default:
      // Exhaustiveness check - if a new geometry type is added in the future,
      // this ensures we handle it explicitly.
      return []
  }
}

/**
 * Calculates the centroid (center point) of a geometry.
 *
 * @param geometry - GeoJSON geometry
 * @returns Centroid as [longitude, latitude], or null if geometry is invalid
 */
function calculateCentroid(geometry: GeneralGeometry): [number, number] | null {
  const coords = extractCoordinatesFromGeometry(geometry)
  if (coords.length === 0) return null

  let sumLon = 0
  let sumLat = 0
  for (const [lon, lat] of coords) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue
    sumLon += lon
    sumLat += lat
  }

  return [sumLon / coords.length, sumLat / coords.length]
}

/**
 * Groups rows within each treatment block into groups based on spatial proximity.
 *
 * Rows are sorted by their spatial position (centroid) and grouped into sequences
 * of at most `spacing` rows. A new group is started when:
 *
 * - The current group reaches `spacing` rows, or
 * - The next row is too far from the current group (exceeds `maxDistance` threshold)
 *
 * Rows are sorted by their centroid coordinates, with the primary sort axis determined
 * by the overall block orientation (longer dimension determines sort axis).
 *
 * Each row is represented as a string identifier in the format `"blockId-rowId"`.
 *
 * @param treatmentBlocks - Array of treatment blocks containing row geometries
 * @param spacing - Number of rows covered by the robot in a single pass (e.g. 6)
 * @param maxDistance - Maximum distance in degrees between consecutive rows in a group (default: 0.001, ~100m)
 * @returns Map keyed by `block_id` with arrays of row groups, where each group is
 *          an array of `"blockId-rowId"` identifiers
 *
 * @example
 * ```ts
 * const groups = groupRowsByProximity(treatmentBlocks, 6)
 * // groups.get(1) -> [
 * //   ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'],
 * //   ['1-7', '1-8', '1-9', '1-10', '1-11', '1-12'],
 * // ]
 * ```
 */
export function groupRowsByProximity(
  treatmentBlocks: TreatmentBlock[],
  spacing: number,
  maxDistance: number = 0.001, // ~100 meters at mid-latitudes
): Map<number, string[][]> {
  const result = new Map<number, string[][]>()

  if (!Array.isArray(treatmentBlocks) || spacing <= 0) {
    return result
  }

  for (const block of treatmentBlocks) {
    const blockId = block.block_id
    const features = block.row_geometries?.features ?? []

    // Extract rows with their centroids
    const rowsWithCentroids = features
      .filter((feature) => feature?.properties != null && feature?.geometry)
      .map((feature) => {
        const props = feature.properties as Record<string, unknown>
        const rowIdRaw = props.row_id
        const blockIdRaw = props.block_id

        const rowId = typeof rowIdRaw === 'number' ? rowIdRaw : Number(rowIdRaw)
        const propBlockId =
          typeof blockIdRaw === 'number' ? blockIdRaw : blockIdRaw != null ? Number(blockIdRaw) : NaN

        if (!Number.isFinite(rowId) || !Number.isFinite(propBlockId)) {
          return null
        }

        const centroid = calculateCentroid(feature.geometry)
        if (!centroid) return null

        return {
          rowId,
          blockId: propBlockId,
          centroid,
          identifier: `${blockId}-${rowId}`,
        }
      })
      .filter(
        (row): row is {
          rowId: number
          blockId: number
          centroid: [number, number]
          identifier: string
        } => row != null
      )

    // Filter to rows that actually belong to this block
    const rowsForBlock = rowsWithCentroids.filter((row) => row.blockId === blockId)

    if (rowsForBlock.length === 0) {
      result.set(blockId, [])
      continue
    }

    // Determine primary sort axis based on block orientation
    // Calculate block bounds to see if it's wider (sort by lat) or taller (sort by lon)
    let minLon = Infinity
    let maxLon = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity

    for (const row of rowsForBlock) {
      const [lon, lat] = row.centroid
      minLon = Math.min(minLon, lon)
      maxLon = Math.max(maxLon, lon)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }

    const lonSpan = maxLon - minLon
    const latSpan = maxLat - minLat

    // Sort by the dimension with larger span (primary axis)
    // If rows run east-west (wide), sort by latitude; if north-south (tall), sort by longitude
    const sortByLat = latSpan > lonSpan

    rowsForBlock.sort((a, b) => {
      if (sortByLat) {
        // Sort by latitude (rows run east-west)
        return a.centroid[1] - b.centroid[1]
      } else {
        // Sort by longitude (rows run north-south)
        return a.centroid[0] - b.centroid[0]
      }
    })

    // Group rows by proximity
    const groups: string[][] = []
    let currentGroup: string[] = []
    let previousCentroid: [number, number] | null = null

    for (const row of rowsForBlock) {
      const isGroupFull = currentGroup.length >= spacing

      // Calculate distance to previous row
      let isTooFar = false
      if (previousCentroid) {
        const [prevLon, prevLat] = previousCentroid
        const [currLon, currLat] = row.centroid
        const distance = Math.sqrt(
          Math.pow(currLon - prevLon, 2) + Math.pow(currLat - prevLat, 2)
        )
        isTooFar = distance > maxDistance
      }

      if (currentGroup.length > 0 && (isGroupFull || isTooFar)) {
        groups.push(currentGroup)
        currentGroup = []
        previousCentroid = null
      }

      currentGroup.push(row.identifier)
      previousCentroid = row.centroid
    }

    if (currentGroup.length > 0) {
      groups.push(currentGroup)
    }

    result.set(blockId, groups)
  }

  return result
}

/**
 * Groups rows within each treatment block into consecutive groups based on robot spacing.
 *
 * Rows are first sorted by numeric `row_id` within each `block_id`, then grouped into
 * **contiguous sequences** of at most `spacing` rows. A new group is started when:
 *
 * - The current contiguous group reaches `spacing` rows, or
 * - The next `row_id` is not exactly `previousRowId + 1` (i.e. there is a gap)
 *
 * This means that non-contiguous `row_id` sequences (e.g. `1,2,3,10,11,12`) will form
 * separate groups even if the first group has not yet reached `spacing` rows; grouping
 * is based on both position and strict contiguity, not simple chunking.
 *
 * Each row is represented as a string identifier in the format `"blockId-rowId"`.
 *
 * @param treatmentBlocks - Array of treatment blocks containing row geometries
 * @param spacing - Number of rows covered by the robot in a single pass (e.g. 6)
 * @returns Map keyed by `block_id` with arrays of row groups, where each group is
 *          an array of `"blockId-rowId"` identifiers
 *
 * @example
 * ```ts
 * const groups = groupRowsBySpacing(treatmentBlocks, 6)
 * // groups.get(1) -> [
 * //   ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'],
 * //   ['1-7', '1-8', '1-9', '1-10', '1-11', '1-12'],
 * // ]
 * ```
 */
export function groupRowsBySpacing(
  treatmentBlocks: TreatmentBlock[],
  spacing: number,
): Map<number, string[][]> {
  const result = new Map<number, string[][]>()

  if (!Array.isArray(treatmentBlocks) || spacing <= 0) {
    return result
  }

  for (const block of treatmentBlocks) {
    const blockId = block.block_id
    const features = block.row_geometries?.features ?? []

    const validRows = features
      .filter((feature) => feature?.properties != null)
      .map((feature) => {
        const props = feature.properties as Record<string, unknown>
        const rowIdRaw = props.row_id
        const blockIdRaw = props.block_id

        const rowId = typeof rowIdRaw === 'number' ? rowIdRaw : Number(rowIdRaw)
        const propBlockId =
          typeof blockIdRaw === 'number' ? blockIdRaw : blockIdRaw != null ? Number(blockIdRaw) : NaN

        if (!Number.isFinite(rowId) || !Number.isFinite(propBlockId)) {
          return null
        }

        return { rowId, blockId: propBlockId }
      })
      .filter((row): row is { rowId: number; blockId: number } => row != null)

    // Filter to rows that actually belong to this block by block_id
    const rowsForBlock = validRows.filter((row) => row.blockId === blockId)

    if (rowsForBlock.length === 0) {
      result.set(blockId, [])
      continue
    }

    rowsForBlock.sort((a, b) => a.rowId - b.rowId)

    const groups: string[][] = []
    let currentGroup: string[] = []
    let previousRowId: number | null = null

    for (const row of rowsForBlock) {
      const isContiguous = previousRowId != null && row.rowId === previousRowId + 1
      const isGroupFull = currentGroup.length >= spacing

      if (currentGroup.length > 0 && (isGroupFull || !isContiguous)) {
        groups.push(currentGroup)
        currentGroup = []
      }

      currentGroup.push(`${blockId}-${row.rowId}`)
      previousRowId = row.rowId
    }

    if (currentGroup.length > 0) {
      groups.push(currentGroup)
    }

    result.set(blockId, groups)
  }

  return result
}

/**
 * Epsilon value for expanding near-degenerate bounding boxes (~10 meters).
 * Used to ensure minimum dimensions for map rendering and click interactions.
 */
const EPSILON = 0.0001

/**
 * Finds the closest pair of points between two arrays of coordinate pairs.
 *
 * Iterates through all finite coordinate pairs in both arrays and returns
 * the pair with the smallest squared distance. Returns null if no valid
 * points are found in either array.
 *
 * @param pointsA - First array of `[longitude, latitude]` coordinate pairs
 * @param pointsB - Second array of `[longitude, latitude]` coordinate pairs
 * @returns Object with `pointA` and `pointB` coordinates and `squaredDistance`,
 *          or null if no valid pair can be found
 */
export function findClosestPoints(
  pointsA: number[][],
  pointsB: number[][],
): { pointA: [number, number]; pointB: [number, number]; squaredDistance: number } | null {
  let closestPair: { pointA: [number, number]; pointB: [number, number]; squaredDistance: number } | null = null
  let minSquaredDistance = Infinity

  for (const coordA of pointsA) {
    const [lonA, latA] = coordA
    if (!Number.isFinite(lonA) || !Number.isFinite(latA)) {
      continue
    }

    for (const coordB of pointsB) {
      const [lonB, latB] = coordB
      if (!Number.isFinite(lonB) || !Number.isFinite(latB)) {
        continue
      }

      const squaredDistance = Math.pow(lonB - lonA, 2) + Math.pow(latB - latA, 2)

      if (squaredDistance < minSquaredDistance) {
        minSquaredDistance = squaredDistance
        closestPair = {
          pointA: [lonA, latA],
          pointB: [lonB, latB],
          squaredDistance,
        }
      }
    }
  }

  return closestPair
}

/**
 * Calculates a rectangular bounding box polygon that encompasses the given row features.
 *
 * The bounding box is returned as a simple GeoJSON polygon using the min/max longitude
 * and latitude found across all coordinates in the input features.
 *
 * The function permits "line-like" bounding boxes (where all points share the same
 * longitude or the same latitude) as long as there is **some** spatial extent in at
 * least one dimension. Only true single-point cases (no extent in either longitude
 * or latitude) return `null`.
 *
 * Near-degenerate cases (where width or height is less than ~10 meters) are expanded
 * using an epsilon buffer to ensure valid, clickable polygons. Thin boxes (< 10m in
 * one dimension) are expanded slightly while preserving the center of the original
 * bounding box.
 *
 * @param rowFeatures - Array of GeoJSON features representing rows
 * @returns GeoJSON polygon representing the bounding box, or `null` if the input
 *          does not contain enough valid coordinates to form a box
 *
 * @example
 * ```ts
 * const bbox = calculateBoundingBox(rowFeatures)
 * // bbox = {
 * //   type: 'Polygon',
 * //   coordinates: [
 * //     [[minLon, minLat], [maxLon, minLat], [maxLon, maxLat], [minLon, maxLat], [minLon, minLat]],
 * //   ],
 * // }
 * ```
 */
export function calculateBoundingBox(
  rowFeatures: Array<GeoFeature<GeneralGeometry>>,
): GeoPolygon | null {
  if (!Array.isArray(rowFeatures) || rowFeatures.length === 0) {
    return null
  }

  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity

  for (const feature of rowFeatures) {
    if (!feature?.geometry) continue
    const coords = extractCoordinatesFromGeometry(feature.geometry)

    for (const coord of coords) {
      const [lon, lat] = coord
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
        continue
      }

      minLon = Math.min(minLon, lon)
      minLat = Math.min(minLat, lat)
      maxLon = Math.max(maxLon, lon)
      maxLat = Math.max(maxLat, lat)
    }
  }

  // Validate bounds
  if (minLon === Infinity || minLat === Infinity || maxLon === -Infinity || maxLat === -Infinity) {
    return null
  }

  const width = maxLon - minLon
  const height = maxLat - minLat

  // Reject true single points (no extent in either dimension)
  if (width === 0 && height === 0) {
    return null
  }

  // Expand near-degenerate dimensions
  let adjustedMinLon = minLon
  let adjustedMaxLon = maxLon
  let adjustedMinLat = minLat
  let adjustedMaxLat = maxLat

  if (width < EPSILON) {
    const center = (minLon + maxLon) / 2
    adjustedMinLon = center - EPSILON / 2
    adjustedMaxLon = center + EPSILON / 2
  }

  if (height < EPSILON) {
    const center = (minLat + maxLat) / 2
    adjustedMinLat = center - EPSILON / 2
    adjustedMaxLat = center + EPSILON / 2
  }

  return {
    type: 'Polygon',
    coordinates: [
      [
        [adjustedMinLon, adjustedMinLat],
        [adjustedMaxLon, adjustedMinLat],
        [adjustedMaxLon, adjustedMaxLat],
        [adjustedMinLon, adjustedMaxLat],
        [adjustedMinLon, adjustedMinLat],
      ],
    ],
  }
}

/**
 * Result structure for multi-block pass geometry generation.
 * Contains the geometry and optional connection LineStrings for rendering.
 */
export interface ConnectedPassGeometryResult {
  /** The main geometry (Polygon for single-block, MultiPolygon for multi-block) */
  geometry: GeneralGeometry
  /** Connection LineStrings between blocks (only populated for multi-block passes) */
  connections?: number[][][]
  /** Red point features for unconnected polygon ends (when pairs are >15m apart or unpaired) */
  pendingPoints?: GeoJSON.Feature<GeoJSON.Point>[]
}

/**
 * Calculates the start and end midpoint coordinates for a polygon based on field orientation.
 * 
 * Returns midpoints of the facing edges (start/end faces) where connections should be placed.
 * For horizontal fields: left (start) and right (end) midpoints at min/max longitude.
 * For vertical fields: bottom (start) and top (end) midpoints at min/max latitude.
 * 
 * @param polygon - The polygon geometry
 * @param orientation - Field orientation ('horizontal' or 'vertical')
 * @returns Object with start and end coordinates as [lon, lat] tuples, or null if bbox is invalid
 */
export function getGroupEnds(
  polygon: GeoPolygon,
  orientation: 'horizontal' | 'vertical'
): { start: [number, number]; end: [number, number] } | null {
  const coords = polygon.coordinates[0]
  if (coords.length < 4) return null

  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity

  for (const [lon, lat] of coords) {
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      minLon = Math.min(minLon, lon)
      maxLon = Math.max(maxLon, lon)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }
  }

  if (minLon === Infinity || maxLon === -Infinity || minLat === Infinity || maxLat === -Infinity) {
    return null
  }

  if (orientation === 'horizontal') {
    // For horizontal rows, left face = start (min lon), right face = end (max lon)
    const centerLat = (minLat + maxLat) / 2
    return {
      start: [minLon, centerLat],
      end: [maxLon, centerLat],
    }
  } else {
    // For vertical rows, bottom face = start (min lat), top face = end (max lat)
    const centerLon = (minLon + maxLon) / 2
    return {
      start: [centerLon, minLat],
      end: [centerLon, maxLat],
    }
  }
}

/**
 * Generates connected pass geometries for cross-block row selections using pairwise connection logic.
 *
 * This function implements a pairwise connection approach: processes the activeSelection array in
 * user-added order, connects only adjacent pairs of groups (G1-G2, G3-G4), auto-connects if
 * centroids are within 15 meters (using turf.distance), otherwise generates red "pending connection"
 * points at unconnected polygon ends. Row orientation is derived from average bearing to identify
 * start/end faces for red point placement.
 *
 * For single-block selections, it returns a simple Polygon with red points on both ends.
 * For cross-block selections, it returns a MultiPolygon containing all block bounding box polygons,
 * with connection information and pending points stored separately.
 *
 * @param rowIds - Array of row identifiers in `"blockId-rowId"` format (preserves user order)
 * @param treatmentBlocks - Array of treatment blocks containing row geometries
 * @returns Result object with geometry, optional connections, and optional pending points, or `null` if no valid geometry can be generated
 *
 * @example
 * ```ts
 * // Single-block selection
 * const result = generateConnectedPassGeometry(['1-1', '1-2', '1-3'], treatmentBlocks)
 * // Returns: { geometry: { type: 'Polygon', coordinates: [...] }, pendingPoints: [startPoint, endPoint] }
 *
 * // Cross-block selection with auto-connect (within 15m)
 * const result = generateConnectedPassGeometry(['1-1', '2-1'], treatmentBlocks)
 * // Returns: { geometry: MultiPolygon, connections: [LineString], pendingPoints: undefined }
 *
 * // Cross-block selection with red points (>15m)
 * const result = generateConnectedPassGeometry(['1-1', '2-1'], treatmentBlocks)
 * // Returns: { geometry: MultiPolygon, connections: undefined, pendingPoints: [point1, point2] }
 * ```
 */
export function generateConnectedPassGeometry(
  rowIds: string[],
  treatmentBlocks: TreatmentBlock[],
): ConnectedPassGeometryResult | null {
  if (!Array.isArray(rowIds) || rowIds.length === 0) {
    return null
  }

  if (!Array.isArray(treatmentBlocks) || treatmentBlocks.length === 0) {
    return null
  }

  // Parse and group rows by block while preserving user order
  // Use a Map to track first occurrence order of each block
  const rowsByBlock = new Map<number, string[]>()
  const blockOrder: number[] = []
  
  for (const rowId of rowIds) {
    const [blockIdPart, rowIdPart] = rowId.split('-')
    const blockId = Number(blockIdPart)
    const rowIdNum = Number(rowIdPart)

    if (!Number.isFinite(blockId) || !Number.isFinite(rowIdNum)) {
      continue
    }

    if (!rowsByBlock.has(blockId)) {
      rowsByBlock.set(blockId, [])
      blockOrder.push(blockId)
    }
    rowsByBlock.get(blockId)!.push(rowId)
  }

  if (rowsByBlock.size === 0) {
    return null
  }

  // Collect row features per block and generate block polygons (preserving order)
  const groups: Array<{ blockId: number; polygon: GeoPolygon; centroid: [number, number] | null; rowIds: string[] }> = []

  for (const blockId of blockOrder) {
    const blockRowIds = rowsByBlock.get(blockId)!
    const block = treatmentBlocks.find((b) => b.block_id === blockId)

    if (!block) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`Treatment block ${blockId} not found`)
      }
      continue
    }

    const rowFeatures: Array<GeoFeature<GeneralGeometry>> = []
    const rowFeaturesList = block.row_geometries?.features ?? []

    for (const rowIdentifier of blockRowIds) {
      const [, rowIdPart] = rowIdentifier.split('-')
      const rowId = Number(rowIdPart)

      if (!Number.isFinite(rowId)) {
        continue
      }

      const feature = rowFeaturesList.find((candidate) => {
        if (!candidate?.properties) return false
        const props = candidate.properties as Record<string, unknown>
        const candidateRowIdRaw = props.row_id
        const candidateBlockIdRaw = props.block_id

        const candidateRowId =
          typeof candidateRowIdRaw === 'number' ? candidateRowIdRaw : Number(candidateRowIdRaw)
        const candidateBlockId =
          typeof candidateBlockIdRaw === 'number'
            ? candidateBlockIdRaw
            : candidateBlockIdRaw != null
              ? Number(candidateBlockIdRaw)
              : NaN

        if (!Number.isFinite(candidateRowId) || !Number.isFinite(candidateBlockId)) {
          return false
        }

        return candidateRowId === rowId && candidateBlockId === blockId
      })

      if (feature) {
        rowFeatures.push(feature)
      }
    }

    const bbox = calculateBoundingBox(rowFeatures)
    if (bbox) {
      const centroid = calculateCentroid(bbox)
      groups.push({ blockId, polygon: bbox, centroid, rowIds: blockRowIds })
    } else {
      if (process.env.NODE_ENV === 'development') {
        console.warn(`Failed to generate bounding box for block ${blockId}`)
      }
    }
  }

  if (groups.length === 0) {
    return null
  }

  // Standardized orientation calculation for both single-group and multi-group cases
  const polygons = groups.map(g => g.polygon)
  const centroids = groups.map(g => g.centroid)
  const orientation = determineOrientation(polygons, centroids)

  // Handle single-group case: return Polygon + red points on both ends
  if (groups.length === 1) {
    const group = groups[0]
    const pendingPoints = generateRedPointsForPolygon(group.polygon, orientation, group.blockId, false, false)
    
    return {
      geometry: group.polygon,
      pendingPoints: pendingPoints.length > 0 ? pendingPoints : undefined,
    }
  }

  // Geometry-based connection algorithm: extend polygon ends and check for intersections
  const connections: number[][][] = []
  const pendingPoints: GeoJSON.Feature<GeoJSON.Point>[] = []
  const connectionStatus = new Map<number, { hasStartConnection: boolean; hasEndConnection: boolean }>()

  // Initialize connection status for all groups
  for (const group of groups) {
    connectionStatus.set(group.blockId, { hasStartConnection: false, hasEndConnection: false })
  }

  // Calculate bearing based on orientation
  // Horizontal fields: extend east/west (bearing 90° or 270°)
  // Vertical fields: extend north/south (bearing 0° or 180°)
  const forwardBearing = orientation === 'horizontal' ? 90 : 0 // East for horizontal, North for vertical
  const backwardBearing = orientation === 'horizontal' ? 270 : 180 // West for horizontal, South for vertical
  const EXTENSION_DISTANCE = 15 // meters

  // Process each polygon to find connections
  for (let i = 0; i < groups.length; i++) {
    const currentGroup = groups[i]
    const currentEnds = getGroupEnds(currentGroup.polygon, orientation)
    
    if (!currentEnds) {
      // Can't determine ends, skip this group
      continue
    }

    const currentStatus = connectionStatus.get(currentGroup.blockId)!

    // Check START end (extend backward)
    if (!currentStatus.hasStartConnection) {
      const startExtensionPoint = destination(
        { type: 'Feature', geometry: { type: 'Point', coordinates: currentEnds.start }, properties: {} },
        EXTENSION_DISTANCE,
        backwardBearing,
        { units: 'meters' }
      )

      if (startExtensionPoint) {
        const extensionLine = lineString([currentEnds.start, startExtensionPoint.geometry.coordinates])
        const intersectingGroups: Array<{ group: typeof groups[0]; overlap: number }> = []

        // Check intersection with all other polygons
        for (let j = 0; j < groups.length; j++) {
          if (i === j) continue // Skip self

          const otherGroup = groups[j]
          const otherPolygonTurf = turfPolygon(otherGroup.polygon.coordinates)
          const intersections = lineIntersect(extensionLine, otherPolygonTurf)

          if (intersections && intersections.features.length > 0) {
            // Calculate overlap: length of extension line that intersects with the polygon
            // For simplicity, use the distance from start to intersection point as overlap measure
            const intersectionPoint = intersections.features[0].geometry.coordinates
            const overlapDistance = distance(
              { type: 'Feature', geometry: { type: 'Point', coordinates: currentEnds.start }, properties: {} },
              { type: 'Feature', geometry: { type: 'Point', coordinates: intersectionPoint }, properties: {} },
              { units: 'meters' }
            )
            intersectingGroups.push({ group: otherGroup, overlap: overlapDistance })
          }
        }

        // If intersections found, connect to the one with most overlap
        if (intersectingGroups.length > 0) {
          intersectingGroups.sort((a, b) => b.overlap - a.overlap) // Sort by overlap descending
          const targetGroup = intersectingGroups[0].group
          const targetEnds = getGroupEnds(targetGroup.polygon, orientation)
          const targetStatus = connectionStatus.get(targetGroup.blockId)!

          if (targetEnds && !targetStatus.hasEndConnection) {
            // Create connection from current start to target end
            connections.push([currentEnds.start, targetEnds.end])
            currentStatus.hasStartConnection = true
            targetStatus.hasEndConnection = true

            if (process.env.NODE_ENV === 'development') {
              console.log('[generateConnectedPassGeometry] Geometry-based connection (start):', {
                fromBlock: currentGroup.blockId,
                toBlock: targetGroup.blockId,
                from: currentEnds.start,
                to: targetEnds.end,
                overlap: intersectingGroups[0].overlap.toFixed(2),
              })
            }
          }
        }
      }
    }

    // Check END (extend forward)
    if (!currentStatus.hasEndConnection) {
      const endExtensionPoint = destination(
        { type: 'Feature', geometry: { type: 'Point', coordinates: currentEnds.end }, properties: {} },
        EXTENSION_DISTANCE,
        forwardBearing,
        { units: 'meters' }
      )

      if (endExtensionPoint) {
        const extensionLine = lineString([currentEnds.end, endExtensionPoint.geometry.coordinates])
        const intersectingGroups: Array<{ group: typeof groups[0]; overlap: number }> = []

        // Check intersection with all other polygons
        for (let j = 0; j < groups.length; j++) {
          if (i === j) continue // Skip self

          const otherGroup = groups[j]
          const otherPolygonTurf = turfPolygon(otherGroup.polygon.coordinates)
          const intersections = lineIntersect(extensionLine, otherPolygonTurf)

          if (intersections && intersections.features.length > 0) {
            // Calculate overlap: distance from end to intersection point
            const intersectionPoint = intersections.features[0].geometry.coordinates
            const overlapDistance = distance(
              { type: 'Feature', geometry: { type: 'Point', coordinates: currentEnds.end }, properties: {} },
              { type: 'Feature', geometry: { type: 'Point', coordinates: intersectionPoint }, properties: {} },
              { units: 'meters' }
            )
            intersectingGroups.push({ group: otherGroup, overlap: overlapDistance })
          }
        }

        // If intersections found, connect to the one with most overlap
        if (intersectingGroups.length > 0) {
          intersectingGroups.sort((a, b) => b.overlap - a.overlap) // Sort by overlap descending
          const targetGroup = intersectingGroups[0].group
          const targetEnds = getGroupEnds(targetGroup.polygon, orientation)
          const targetStatus = connectionStatus.get(targetGroup.blockId)!

          if (targetEnds && !targetStatus.hasStartConnection) {
            // Create connection from current end to target start
            connections.push([currentEnds.end, targetEnds.start])
            currentStatus.hasEndConnection = true
            targetStatus.hasStartConnection = true

            if (process.env.NODE_ENV === 'development') {
              console.log('[generateConnectedPassGeometry] Geometry-based connection (end):', {
                fromBlock: currentGroup.blockId,
                toBlock: targetGroup.blockId,
                from: currentEnds.end,
                to: targetEnds.start,
                overlap: intersectingGroups[0].overlap.toFixed(2),
              })
            }
          }
        }
      }
    }
  }

  // Generate red points for all unconnected ends
  for (const group of groups) {
    const status = connectionStatus.get(group.blockId)!
    
    if (!status.hasStartConnection && !status.hasEndConnection) {
      // No connections at all: generate points at both ends
      const points = generateRedPointsForPolygon(group.polygon, orientation, group.blockId, false, false)
      pendingPoints.push(...points)
    } else if (!status.hasStartConnection) {
      // Only end connected: generate point at start
      const points = generateRedPointsForPolygon(group.polygon, orientation, group.blockId, false, true)
      pendingPoints.push(...points)
    } else if (!status.hasEndConnection) {
      // Only start connected: generate point at end
      const points = generateRedPointsForPolygon(group.polygon, orientation, group.blockId, true, false)
      pendingPoints.push(...points)
    }
    // If both ends are connected, no red points needed
  }

  // Build MultiPolygon from all group polygons
  const polygonCoordinates: number[][][][] = groups.map((group) => group.polygon.coordinates)

  return {
    geometry: {
      type: 'MultiPolygon',
      coordinates: polygonCoordinates,
    },
    connections: connections.length > 0 ? connections : undefined,
    pendingPoints: pendingPoints.length > 0 ? pendingPoints : undefined,
  }
}

/**
 * Determines field orientation (horizontal vs vertical) from polygon geometries.
 * Uses centroid-based average bearing approach when possible, falls back to width/height heuristic.
 * 
 * @param polygons - Array of polygon geometries
 * @param centroids - Optional array of centroids corresponding to polygons (for bearing calculation)
 * @returns 'horizontal' or 'vertical' orientation
 */
function determineOrientation(
  polygons: GeoPolygon[],
  centroids?: Array<[number, number] | null>
): 'horizontal' | 'vertical' {
  if (polygons.length === 0) return 'horizontal'

  // Primary approach: Use bbox aspect ratio for each polygon (reliable for rectangles)
  let horizontalVotes = 0
  let verticalVotes = 0
  let ambiguousCount = 0

  for (const polygon of polygons) {
    const coords = polygon.coordinates[0]
    if (coords.length < 4) continue

    let minLon = Infinity
    let maxLon = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity

    for (const [lon, lat] of coords) {
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        minLon = Math.min(minLon, lon)
        maxLon = Math.max(maxLon, lon)
        minLat = Math.min(minLat, lat)
        maxLat = Math.max(maxLat, lat)
      }
    }

    if (minLon !== Infinity && maxLon !== -Infinity && minLat !== Infinity && maxLat !== -Infinity) {
      const width = maxLon - minLon
      const height = maxLat - minLat
      
      // Determine orientation: if width > height * 1.1 → horizontal; if height > width * 1.1 → vertical
      // If within 10% threshold, consider ambiguous
      if (width > height * 1.1) {
        horizontalVotes++
      } else if (height > width * 1.1) {
        verticalVotes++
      } else {
        ambiguousCount++
      }
    }
  }

  // Use majority vote: if >60% agreement, return that orientation
  const totalVotes = horizontalVotes + verticalVotes + ambiguousCount
  if (totalVotes > 0) {
    const horizontalRatio = horizontalVotes / totalVotes
    const verticalRatio = verticalVotes / totalVotes
    
    if (horizontalRatio > 0.6) {
      return 'horizontal'
    }
    if (verticalRatio > 0.6) {
      return 'vertical'
    }
    // If aspect ratios are ambiguous (within 10% threshold for most polygons), proceed to fallback
  }

  // Fallback: Use centroid-based bearing only when aspect ratio is inconclusive
  if (centroids && centroids.length >= 2) {
    const bearings: number[] = []
    for (let i = 0; i < centroids.length - 1; i++) {
      const centroid1 = centroids[i]
      const centroid2 = centroids[i + 1]
      if (centroid1 && centroid2) {
        const b = bearing(
          { type: 'Feature', geometry: { type: 'Point', coordinates: centroid1 }, properties: {} },
          { type: 'Feature', geometry: { type: 'Point', coordinates: centroid2 }, properties: {} }
        )
        if (Number.isFinite(b)) {
          bearings.push(b)
        }
      }
    }

    if (bearings.length > 0) {
      const avgBearing = bearings.reduce((sum, b) => sum + (b < 0 ? b + 360 : b), 0) / bearings.length
      // Determine orientation: if bearing is closer to 0/180° (north-south), rows are horizontal (ends = left/right)
      // If closer to 90/270° (east-west), rows are vertical (ends = top/bottom)
      const normalizedBearing = avgBearing % 180
      const isHorizontal = normalizedBearing < 45 || normalizedBearing > 135
      return isHorizontal ? 'horizontal' : 'vertical'
    }
  }

  // Final fallback: Return 'horizontal' as default if both methods fail
  return 'horizontal'
}

/**
 * Generates red Point features at unconnected polygon ends.
 * 
 * @param polygon - The polygon geometry
 * @param orientation - Field orientation ('horizontal' or 'vertical')
 * @param groupId - Identifier for the group (block ID)
 * @param hasStartConnection - Whether the start face is already connected
 * @param hasEndConnection - Whether the end face is already connected
 * @returns Array of Point features for unconnected ends
 */
function generateRedPointsForPolygon(
  polygon: GeoPolygon,
  orientation: 'horizontal' | 'vertical',
  groupId: number,
  hasStartConnection: boolean,
  hasEndConnection: boolean
): GeoJSON.Feature<GeoJSON.Point>[] {
  const points: GeoJSON.Feature<GeoJSON.Point>[] = []
  
  // Use getGroupEnds helper to compute end midpoints (ensures consistency with connection endpoints)
  const ends = getGroupEnds(polygon, orientation)
  if (!ends) {
    return points
  }

  if (!hasStartConnection) {
    // Start face
    points.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: ends.start,
      },
      properties: {
        type: 'start',
        groupId: groupId.toString(),
      },
    })
  }

  if (!hasEndConnection) {
    // End face
    points.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: ends.end,
      },
      properties: {
        type: 'end',
        groupId: groupId.toString(),
      },
    })
  }

  return points
}

type GroupedRowFeature = GeoFeature<GeoPolygon> & {
  properties: {
    /**
     * Row identifiers in `"blockId-rowId"` format.
     * 
     * Note: When features are added to Mapbox GL JS sources, this array may be
     * serialized to a JSON string. Consumers should use defensive parsing to handle
     * both string and array formats.
     */
    rows: string[]
    /** Stable identifier for this contiguous row group within a block */
    groupId: string
  }
}

/**
 * Result of createGroupedRowFeatures including metadata about omitted groups.
 */
export interface GroupedRowFeaturesResult {
  /** GeoJSON FeatureCollection of grouped row polygons */
  features: GeoFeatureCollection<GeoPolygon>
  /** Number of groups that were omitted due to size limits (if cap was applied) */
  omittedCount?: number
  /** Total number of groups before any cap was applied */
  totalCount?: number
}

/**
 * Creates a GeoJSON FeatureCollection of grouped row polygons for job planning.
 *
 * Each feature represents a selectable "pass unit" covering `spacing` rows (or fewer
 * for the final group in a block). The `properties.rows` array contains the row
 * identifiers in `"blockId-rowId"` format used by the job store.
 *
 * For extremely large fields, the function applies an optional cap (default: 5000 groups)
 * to prevent performance issues. When the cap is exceeded, extra groups are dropped
 * and the result includes metadata about omitted groups.
 *
 * The returned object includes:
 * - `features`: GeoJSON FeatureCollection of bounding box polygons
 * - `omittedCount`: Number of groups omitted due to size limits (if cap was applied)
 * - `totalCount`: Total number of groups before any cap was applied
 *
 * Each feature's `properties` object is guaranteed (at runtime) to include:
 *
 * - `rows: string[]` — Array of row identifiers in `"blockId-rowId"` format
 * - `groupId: string` — Stable identifier in the form `"block_<blockId>_group_<index>"`
 *
 * @param treatmentBlocks - Array of treatment blocks containing row geometries
 * @param spacing - Number of rows covered by the robot in a single pass
 * @param useProximity - If true, group rows by spatial proximity instead of sequential row_id (default: false)
 * @param maxDistance - Maximum distance in degrees between consecutive rows when using proximity grouping (default: 0.001, ~100m)
 * @param maxGroups - Maximum number of groups to return (default: 5000). Set to 0 or Infinity to disable cap.
 * @returns Result object with FeatureCollection and metadata about omitted groups
 *
 * @example
 * ```ts
 * // Group by sequential row_id (default)
 * const result = createGroupedRowFeatures(treatmentBlocks, 6)
 * const features = result.features
 *
 * // Group by spatial proximity
 * const result = createGroupedRowFeatures(treatmentBlocks, 6, true)
 *
 * // When user clicks a polygon:
 * const selectedRows = result.features.features[0].properties.rows
 * jobStore.addToSelection(selectedRows)
 *
 * // Check if groups were omitted:
 * if (result.omittedCount && result.omittedCount > 0) {
 *   console.warn(`${result.omittedCount} groups were omitted due to size limits`)
 * }
 * ```
 */
export function createGroupedRowFeatures(
  treatmentBlocks: TreatmentBlock[],
  spacing: number,
  useProximity: boolean = false,
  maxDistance: number = 0.001,
  maxGroups: number = 5000,
): GroupedRowFeaturesResult {
  const rowGroupsByBlock = useProximity
    ? groupRowsByProximity(treatmentBlocks, spacing, maxDistance)
    : groupRowsBySpacing(treatmentBlocks, spacing)
  const features: GroupedRowFeature[] = []

  if (!Array.isArray(treatmentBlocks) || rowGroupsByBlock.size === 0) {
    return {
      features: {
        type: 'FeatureCollection',
        features,
        properties: null,
      },
    }
  }

  // Simple lookup by block_id for efficiency
  const blockById = new Map<number, TreatmentBlock>()
  for (const block of treatmentBlocks) {
    blockById.set(block.block_id, block)
  }

  for (const [blockId, groups] of rowGroupsByBlock.entries()) {
    const block = blockById.get(blockId)
    if (!block) continue

    const rowFeatures = block.row_geometries?.features ?? []

    for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
      const group = groups[groupIndex]

      // Resolve the actual row features for this group
      const featuresForGroup: GeoFeature<GeneralGeometry>[] = []

      for (const rowIdentifier of group) {
        const [, rowIdPart] = rowIdentifier.split('-')
        const rowId = Number(rowIdPart)
        if (!Number.isFinite(rowId)) continue

        const feature = rowFeatures.find((candidate) => {
          if (!candidate?.properties) return false
          const props = candidate.properties as Record<string, unknown>
          const candidateRowIdRaw = props.row_id
          const candidateBlockIdRaw = props.block_id

          const candidateRowId =
            typeof candidateRowIdRaw === 'number' ? candidateRowIdRaw : Number(candidateRowIdRaw)
          const candidateBlockId =
            typeof candidateBlockIdRaw === 'number'
              ? candidateBlockIdRaw
              : candidateBlockIdRaw != null
                ? Number(candidateBlockIdRaw)
                : NaN

          if (!Number.isFinite(candidateRowId) || !Number.isFinite(candidateBlockId)) {
            return false
          }

          return candidateRowId === rowId && candidateBlockId === blockId
        })

        if (feature) {
          featuresForGroup.push(feature)
        }
      }

      const bbox = calculateBoundingBox(featuresForGroup)
      if (!bbox) {
        continue
      }

      const feature: GroupedRowFeature = {
        type: 'Feature',
        geometry: bbox,
        properties: {
          rows: group,
          groupId: `block_${blockId}_group_${groupIndex}`,
        },
      }

      features.push(feature)
    }
  }

  // Apply cap if specified and exceeded
  const totalCount = features.length
  let omittedCount = 0
  let finalFeatures = features

  if (maxGroups > 0 && Number.isFinite(maxGroups) && totalCount > maxGroups) {
    finalFeatures = features.slice(0, maxGroups)
    omittedCount = totalCount - maxGroups
  }

  return {
    features: {
      type: 'FeatureCollection',
      features: finalFeatures,
      properties: null,
    },
    ...(omittedCount > 0 ? { omittedCount, totalCount } : {}),
  }
}



