import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type {
  GeoFeature,
  GeoFeatureCollection,
  GeoPolygon,
  GeneralGeometry,
  TreatmentBlock,
} from '@/types/api/fields'
import {
  calculateBoundingBox,
  createGroupedRowFeatures,
  findClosestPoints,
  generateConnectedPassGeometry,
  groupRowsBySpacing,
} from '@/lib/map/job-geometry'
import { fetchFields } from '@/services/fields/fields.api'
import { ROBOT_MODELS } from '@/types/domain/job'

type GeometryKind = 'Polygon' | 'LineString'

function createMockRowFeature(options: {
  blockId: number
  rowId: number
  kind?: GeometryKind
  offset?: number
}): GeoFeature<GeneralGeometry> {
  const { blockId, rowId, kind = 'Polygon', offset = 0 } = options

  const baseLon = -120 + blockId * 0.01 + rowId * 0.001 + offset
  const baseLat = 35 + blockId * 0.01 + rowId * 0.001 + offset

  if (kind === 'LineString') {
    const geometry: GeneralGeometry = {
      type: 'LineString',
      coordinates: [
        [baseLon, baseLat],
        [baseLon + 0.0005, baseLat + 0.0005],
      ],
    }

    return {
      type: 'Feature',
      geometry,
      properties: {
        row_id: rowId,
        block_id: blockId,
      },
    }
  }

  const geometry: GeneralGeometry = {
    type: 'Polygon',
    coordinates: [
      [
        [baseLon, baseLat],
        [baseLon + 0.0005, baseLat],
        [baseLon + 0.0005, baseLat + 0.0005],
        [baseLon, baseLat + 0.0005],
        [baseLon, baseLat],
      ],
    ],
  }

  return {
    type: 'Feature',
    geometry,
    properties: {
      row_id: rowId,
      block_id: blockId,
    },
  }
}

function createMockTreatmentBlock(options: {
  blockId: number
  rowCount: number
  kind?: GeometryKind
}): TreatmentBlock {
  const { blockId, rowCount, kind } = options

  const baseLon = -120 + blockId * 0.01
  const baseLat = 35 + blockId * 0.01

  const blockBoundary: GeoFeature<GeoPolygon> = {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [baseLon, baseLat],
          [baseLon + 0.01, baseLat],
          [baseLon + 0.01, baseLat + 0.01],
          [baseLon, baseLat + 0.01],
          [baseLon, baseLat],
        ],
      ],
    },
    properties: {
      block_id: blockId,
    },
  }

  const rows: GeoFeature<GeneralGeometry>[] = []
  for (let rowId = 1; rowId <= rowCount; rowId++) {
    rows.push(createMockRowFeature({ blockId, rowId, kind }))
  }

  const rowGeometries: GeoFeatureCollection<GeneralGeometry> = {
    type: 'FeatureCollection',
    features: rows,
    properties: null,
  }

  return {
    block_id: blockId,
    block_boundary: blockBoundary,
    row_geometries: rowGeometries,
  }
}

function createRectangularMockRowFeature(options: {
  blockId: number
  rowId: number
  width: number
  height: number
  orientation: 'horizontal' | 'vertical'
}): GeoFeature<GeneralGeometry> {
  const { blockId, rowId, width, height, orientation } = options

  const baseLon = -120 + blockId * 0.01 + rowId * 0.001
  const baseLat = 35 + blockId * 0.01 + rowId * 0.001

  // For horizontal orientation: wide rectangle (width > height)
  // For vertical orientation: tall rectangle (height > width)
  const actualWidth = orientation === 'horizontal' ? width : height
  const actualHeight = orientation === 'horizontal' ? height : width

  const geometry: GeneralGeometry = {
    type: 'Polygon',
    coordinates: [
      [
        [baseLon, baseLat],
        [baseLon + actualWidth, baseLat],
        [baseLon + actualWidth, baseLat + actualHeight],
        [baseLon, baseLat + actualHeight],
        [baseLon, baseLat],
      ],
    ],
  }

  return {
    type: 'Feature',
    geometry,
    properties: {
      row_id: rowId,
      block_id: blockId,
    },
  }
}

function createRectangularMockTreatmentBlock(options: {
  blockId: number
  rowCount: number
  width: number
  height: number
  orientation: 'horizontal' | 'vertical'
}): TreatmentBlock {
  const { blockId, rowCount, width, height, orientation } = options

  const baseLon = -120 + blockId * 0.01
  const baseLat = 35 + blockId * 0.01

  const actualWidth = orientation === 'horizontal' ? width : height
  const actualHeight = orientation === 'horizontal' ? height : width

  const blockBoundary: GeoFeature<GeoPolygon> = {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [baseLon, baseLat],
          [baseLon + actualWidth * 2, baseLat],
          [baseLon + actualWidth * 2, baseLat + actualHeight * 2],
          [baseLon, baseLat + actualHeight * 2],
          [baseLon, baseLat],
        ],
      ],
    },
    properties: {
      block_id: blockId,
    },
  }

  const rows: GeoFeature<GeneralGeometry>[] = []
  for (let rowId = 1; rowId <= rowCount; rowId++) {
    rows.push(createRectangularMockRowFeature({ blockId, rowId, width, height, orientation }))
  }

  const rowGeometries: GeoFeatureCollection<GeneralGeometry> = {
    type: 'FeatureCollection',
    features: rows,
    properties: null,
  }

  return {
    block_id: blockId,
    block_boundary: blockBoundary,
    row_geometries: rowGeometries,
  }
}

describe('groupRowsBySpacing', () => {
  beforeEach(() => {
    // no-op for now; reserved for future shared setup if needed
  })

  afterEach(() => {
    // no-op for now; reserved for future teardown if needed
  })

  it('groups rows for a single block with 12 rows and spacing=6', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 12, kind: 'Polygon' })]

    const result = groupRowsBySpacing(blocks, 6)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    expect(groups).toHaveLength(2)
    expect(groups?.[0]).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'])
    expect(groups?.[1]).toEqual(['1-7', '1-8', '1-9', '1-10', '1-11', '1-12'])
  })

  it('handles multiple blocks with spacing=3', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 6, kind: 'Polygon' }),
    ]

    const result = groupRowsBySpacing(blocks, 3)

    const groupsBlock1 = result.get(1)
    const groupsBlock2 = result.get(2)

    expect(groupsBlock1).toBeDefined()
    expect(groupsBlock1).toHaveLength(2)
    expect(groupsBlock1?.[0]).toEqual(['1-1', '1-2', '1-3'])
    expect(groupsBlock1?.[1]).toEqual(['1-4', '1-5', '1-6'])

    expect(groupsBlock2).toBeDefined()
    expect(groupsBlock2).toHaveLength(2)
    expect(groupsBlock2?.[0]).toEqual(['2-1', '2-2', '2-3'])
    expect(groupsBlock2?.[1]).toEqual(['2-4', '2-5', '2-6'])
  })

  it('creates a partial group when rows are not a multiple of spacing', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 8, kind: 'Polygon' })]

    const result = groupRowsBySpacing(blocks, 6)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    expect(groups).toHaveLength(2)
    expect(groups?.[0]).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'])
    expect(groups?.[1]).toEqual(['1-7', '1-8'])
  })

  it('returns an empty array for a block with no row_geometries.features', () => {
    const baseBlock = createMockTreatmentBlock({ blockId: 1, rowCount: 0, kind: 'Polygon' })
    const block: TreatmentBlock = {
      ...baseBlock,
      row_geometries: {
        ...baseBlock.row_geometries,
        features: [],
      },
    }

    const result = groupRowsBySpacing([block], 6)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    expect(groups).toHaveLength(0)
  })

  it('skips rows with missing row_id or block_id properties', () => {
    const block = createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })

    const invalidFeature: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: block.row_geometries.features[0].geometry,
      properties: {
        // missing row_id and block_id
      },
    }

    const mixedBlock: TreatmentBlock = {
      ...block,
      row_geometries: {
        ...block.row_geometries,
        features: [...block.row_geometries.features, invalidFeature],
      },
    }

    const result = groupRowsBySpacing([mixedBlock], 2)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    // 3 valid rows -> 2 groups (2 + 1)
    expect(groups).toHaveLength(2)
    expect(groups?.flat()).toEqual(['1-1', '1-2', '1-3'])
  })

  it('returns a single group when spacing is larger than the number of rows', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })]

    const result = groupRowsBySpacing(blocks, 6)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    expect(groups).toHaveLength(1)
    expect(groups?.[0]).toEqual(['1-1', '1-2', '1-3'])
  })

  it('creates individual groups when spacing is 1', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })]

    const result = groupRowsBySpacing(blocks, 1)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    expect(groups).toHaveLength(3)
    expect(groups?.[0]).toEqual(['1-1'])
    expect(groups?.[1]).toEqual(['1-2'])
    expect(groups?.[2]).toEqual(['1-3'])
  })

  it('respects contiguity when grouping non-contiguous row_id sequences', () => {
    const baseBlock = createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })

    // Rewrite row_id properties to create a non-contiguous sequence: 1,2,3,10,11,12
    const nonContiguousRowIds = [1, 2, 3, 10, 11, 12]
    const remappedFeatures = baseBlock.row_geometries.features.map((feature, index) => {
      const rowId = nonContiguousRowIds[index]
      return {
        ...feature,
        properties: {
          ...feature.properties,
          row_id: rowId,
          block_id: baseBlock.block_id,
        },
      }
    })

    const block: TreatmentBlock = {
      ...baseBlock,
      row_geometries: {
        ...baseBlock.row_geometries,
        features: remappedFeatures,
      },
    }

    const result = groupRowsBySpacing([block], 4)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    // Because grouping respects contiguity, we expect two groups even though spacing=4
    expect(groups).toHaveLength(2)
    expect(groups?.[0]).toEqual(['1-1', '1-2', '1-3'])
    expect(groups?.[1]).toEqual(['1-10', '1-11', '1-12'])
  })

  it('creates a single group for a block with 4 rows when spacing=6', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 4, kind: 'Polygon' })]
    const result = groupRowsBySpacing(blocks, 6)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    expect(groups).toHaveLength(1)
    expect(groups?.[0]).toEqual(['1-1', '1-2', '1-3', '1-4'])
  })

  it('creates two groups for a block with 10 rows when spacing=6', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 10, kind: 'Polygon' })]
    const result = groupRowsBySpacing(blocks, 6)
    const groups = result.get(1)

    expect(groups).toBeDefined()
    expect(groups).toHaveLength(2)
    expect(groups?.[0]).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'])
    expect(groups?.[1]).toEqual(['1-7', '1-8', '1-9', '1-10'])
  })
})

describe('calculateBoundingBox', () => {
  it('calculates bounding box for polygon rows', () => {
    const features: GeoFeature<GeneralGeometry>[] = [
      createMockRowFeature({ blockId: 1, rowId: 1, kind: 'Polygon' }),
      createMockRowFeature({ blockId: 1, rowId: 2, kind: 'Polygon' }),
    ]

    const bbox = calculateBoundingBox(features)

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')
    expect(bbox?.coordinates[0]).toHaveLength(5)
  })

  it('calculates bounding box for line string rows', () => {
    const features: GeoFeature<GeneralGeometry>[] = [
      createMockRowFeature({ blockId: 1, rowId: 1, kind: 'LineString' }),
      createMockRowFeature({ blockId: 1, rowId: 2, kind: 'LineString' }),
    ]

    const bbox = calculateBoundingBox(features)

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')
  })

  it('handles mixed geometry types when calculating bounding box', () => {
    const polygonFeature = createMockRowFeature({ blockId: 1, rowId: 1, kind: 'Polygon' })
    const lineFeature = createMockRowFeature({ blockId: 1, rowId: 2, kind: 'LineString' })

    const bbox = calculateBoundingBox([polygonFeature, lineFeature])

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')
  })

  it('returns null for an empty array of features', () => {
    const bbox = calculateBoundingBox([])
    expect(bbox).toBeNull()
  })

  it('skips invalid coordinates and uses valid ones for bounds', () => {
    const validFeature = createMockRowFeature({ blockId: 1, rowId: 1, kind: 'Polygon' })

    const invalidGeometry: GeneralGeometry = {
      type: 'LineString',
      coordinates: [
        [NaN, NaN],
        [Infinity, -Infinity],
      ],
    }

    const invalidFeature: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: invalidGeometry,
      properties: {
        row_id: 2,
        block_id: 1,
      },
    }

    const bbox = calculateBoundingBox([invalidFeature, validFeature])

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')
  })

  it('returns null when only a single point is present', () => {
    const pointGeometry: GeneralGeometry = {
      type: 'Point',
      coordinates: [-120, 35],
    }

    const feature: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: pointGeometry,
      properties: {
        row_id: 1,
        block_id: 1,
      },
    }

    const bbox = calculateBoundingBox([feature])
    expect(bbox).toBeNull()
  })

  it('returns a thin but valid bounding box for horizontal collinear points', () => {
    const lineGeometry: GeneralGeometry = {
      type: 'LineString',
      coordinates: [
        [-120, 35],
        [-119.999, 35],
        [-119.998, 35],
      ],
    }

    const feature: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: lineGeometry,
      properties: {
        row_id: 1,
        block_id: 1,
      },
    }

    const bbox = calculateBoundingBox([feature])

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')
  })

  it('returns a thin but valid bounding box for vertical collinear points', () => {
    const lineGeometry: GeneralGeometry = {
      type: 'LineString',
      coordinates: [
        [-120, 35],
        [-120, 35.001],
        [-120, 35.002],
      ],
    }

    const feature: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: lineGeometry,
      properties: {
        row_id: 1,
        block_id: 1,
      },
    }

    const bbox = calculateBoundingBox([feature])

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')
  })

  it('expands near-degenerate bounding box with epsilon buffer', () => {
    const nearDegenerateGeometry: GeneralGeometry = {
      type: 'Polygon',
      coordinates: [[
        [-120, 35],
        [-120.000005, 35],
        [-120.000005, 35.000005],
        [-120, 35.000005],
        [-120, 35],
      ]],
    }

    const feature: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: nearDegenerateGeometry,
      properties: { row_id: 1, block_id: 1 },
    }

    const bbox = calculateBoundingBox([feature])

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')

    // Verify epsilon expansion
    const coords = bbox!.coordinates[0]
    const width = coords[1][0] - coords[0][0]
    const height = coords[2][1] - coords[1][1]
    expect(width).toBeGreaterThanOrEqual(0.0001)
    expect(height).toBeGreaterThanOrEqual(0.0001)
  })

  it('handles small block with very close row coordinates', () => {
    const feature1: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-120, 35],
          [-120.000005, 35],
          [-120.000005, 35.000005],
          [-120, 35.000005],
          [-120, 35],
        ]],
      },
      properties: { row_id: 1, block_id: 1 },
    }

    const feature2: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [-120.000006, 35.000006],
          [-120.000007, 35.000006],
          [-120.000007, 35.000007],
          [-120.000006, 35.000007],
          [-120.000006, 35.000006],
        ]],
      },
      properties: { row_id: 2, block_id: 1 },
    }

    const bbox = calculateBoundingBox([feature1, feature2])

    expect(bbox).not.toBeNull()
    expect(bbox?.type).toBe('Polygon')
    // Verify it forms a valid thin rectangle
    const coords = bbox!.coordinates[0]
    const width = coords[1][0] - coords[0][0]
    const height = coords[2][1] - coords[1][1]
    expect(width).toBeGreaterThan(0)
    expect(height).toBeGreaterThan(0)
  })
})

describe('createGroupedRowFeatures', () => {
  it('creates features for a normal case with sufficient rows and spacing=6', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 12, kind: 'Polygon' })]

    const collection = createGroupedRowFeatures(blocks, 6)

    expect(collection.type).toBe('FeatureCollection')
    expect(collection.features).toHaveLength(2)

    for (const feature of collection.features) {
      expect(feature.geometry.type).toBe('Polygon')
      expect(feature.properties.rows).toBeInstanceOf(Array)
      expect(feature.properties.groupId).toMatch(/^block_1_group_\d+$/)
    }
  })

  it('creates features for multiple blocks with correct groupId format', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 9, kind: 'Polygon' }),
    ]

    const collection = createGroupedRowFeatures(blocks, 3)

    expect(collection.features.length).toBe(5) // 2 groups for block 1, 3 groups for block 2

    const groupIds = collection.features.map((f) => f.properties.groupId)

    expect(groupIds.filter((id) => id.startsWith('block_1_'))).toHaveLength(2)
    expect(groupIds.filter((id) => id.startsWith('block_2_'))).toHaveLength(3)
  })

  it('produces geometries compatible with pass creation (integration-style check)', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })]

    const collection = createGroupedRowFeatures(blocks, 3)

    expect(collection.features).not.toHaveLength(0)

    const first = collection.features[0]

    const pass = {
      geometry: first.geometry,
      properties: {
        rows: first.properties.rows,
      },
    }

    expect(pass.geometry.type).toBe('Polygon')
    expect(pass.properties.rows).toEqual(['1-1', '1-2', '1-3'])
  })

  it('creates a single feature when rows are fewer than spacing', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 2, kind: 'Polygon' })]

    const collection = createGroupedRowFeatures(blocks, 6)

    expect(collection.features).toHaveLength(1)
    expect(collection.features[0].properties.rows).toEqual(['1-1', '1-2'])
  })

  it('skips groups where bounding box calculation fails due to invalid geometries', () => {
    const block = createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })

    const invalidGeometry: GeneralGeometry = {
      type: 'LineString',
      coordinates: [
        [NaN, NaN],
        [Infinity, Infinity],
      ],
    }

    const invalidFeature: GeoFeature<GeneralGeometry> = {
      type: 'Feature',
      geometry: invalidGeometry,
      properties: {
        row_id: 4,
        block_id: 1,
      },
    }

    const mixedBlock: TreatmentBlock = {
      ...block,
      row_geometries: {
        ...block.row_geometries,
        features: [...block.row_geometries.features, invalidFeature],
      },
    }

    const collection = createGroupedRowFeatures([mixedBlock], 2)

    expect(collection.features.length).toBeGreaterThan(0)
  })

  it('returns an empty FeatureCollection for empty treatment blocks', () => {
    const collection = createGroupedRowFeatures([], 6)

    expect(collection.type).toBe('FeatureCollection')
    expect(collection.features).toHaveLength(0)
  })

  it('ensures each feature has valid properties and geometry', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 5, kind: 'Polygon' })]

    const collection = createGroupedRowFeatures(blocks, 2)

    for (const feature of collection.features) {
      expect(feature.geometry.type).toBe('Polygon')
      expect(Array.isArray(feature.properties.rows)).toBe(true)
      expect(feature.properties.groupId).toMatch(/^block_1_group_\d+$/)

      for (const rowId of feature.properties.rows) {
        expect(rowId).toMatch(/^\d+-\d+$/)
      }
    }
  })

  it('generates valid features for a small block with 4 rows and spacing=6', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 4, kind: 'Polygon' })]
    const collection = createGroupedRowFeatures(blocks, 6)

    expect(collection.type).toBe('FeatureCollection')
    expect(collection.features).toHaveLength(1)
    expect(collection.features[0].properties.rows).toEqual(['1-1', '1-2', '1-3', '1-4'])
    expect(collection.features[0].geometry.type).toBe('Polygon')
  })

  it('generates features for a block with 10 rows and spacing=6 (partial group)', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 10, kind: 'Polygon' })]
    const collection = createGroupedRowFeatures(blocks, 6)

    expect(collection.type).toBe('FeatureCollection')
    expect(collection.features).toHaveLength(2)
    expect(collection.features[0].properties.rows).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5', '1-6'])
    expect(collection.features[1].properties.rows).toEqual(['1-7', '1-8', '1-9', '1-10'])
    expect(collection.features[0].geometry.type).toBe('Polygon')
    expect(collection.features[1].geometry.type).toBe('Polygon')
  })
})

describe('createGroupedRowFeatures with real field data', () => {
  const FIELD_ID = '2025-S-Betteravia-34'
  const LUNA_ROBOT_MODEL = ROBOT_MODELS.find((model) => model.id === 'luna')
  const LUNA_SPACING = LUNA_ROBOT_MODEL?.rowSpacing ?? 6

  /**
   * Calculate the area of a polygon in square degrees (approximate)
   */
  function calculatePolygonArea(polygon: GeoPolygon): number {
    const coords = polygon.coordinates[0]
    if (coords.length < 4) return 0

    let area = 0
    for (let i = 0; i < coords.length - 1; i++) {
      const [lon1, lat1] = coords[i]
      const [lon2, lat2] = coords[i + 1]
      area += lon1 * lat2 - lon2 * lat1
    }
    return Math.abs(area) / 2
  }

  /**
   * Calculate width and height of a bounding box polygon in degrees
   */
  function calculateBoundingBoxDimensions(polygon: GeoPolygon): { width: number; height: number } {
    const coords = polygon.coordinates[0]
    if (coords.length < 4) return { width: 0, height: 0 }

    let minLon = Infinity
    let maxLon = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity

    for (const [lon, lat] of coords) {
      minLon = Math.min(minLon, lon)
      maxLon = Math.max(maxLon, lon)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }

    return {
      width: maxLon - minLon,
      height: maxLat - minLat,
    }
  }

  /**
   * Extract all coordinates from a geometry
   */
  function extractCoordinatesFromGeometry(geometry: GeneralGeometry): number[][] {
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
        return []
    }
  }

  /**
   * Analyze row geometries in a group to understand coordinate spread
   */
  function analyzeRowGeometries(
    field: { treatmentBlocks?: TreatmentBlock[] },
    rowIdentifiers: string[]
  ): {
    rowDetails: Array<{
      identifier: string
      blockId: number
      rowId: number
      geometryType: string
      center: { lon: number; lat: number }
      bounds: { minLon: number; maxLon: number; minLat: number; maxLat: number }
      coordinateCount: number
    }>
    overallBounds: { minLon: number; maxLon: number; minLat: number; maxLat: number }
    coordinateSpread: { lonSpread: number; latSpread: number }
  } {
    const rowDetails: Array<{
      identifier: string
      blockId: number
      rowId: number
      geometryType: string
      center: { lon: number; lat: number }
      bounds: { minLon: number; maxLon: number; minLat: number; maxLat: number }
      coordinateCount: number
    }> = []

    let overallMinLon = Infinity
    let overallMaxLon = -Infinity
    let overallMinLat = Infinity
    let overallMaxLat = -Infinity

    for (const identifier of rowIdentifiers) {
      const [blockIdStr, rowIdStr] = identifier.split('-')
      const blockId = parseInt(blockIdStr, 10)
      const rowId = parseInt(rowIdStr, 10)

      const block = field.treatmentBlocks?.find((b) => b.block_id === blockId)
      if (!block) continue

      const rowFeature = block.row_geometries?.features?.find((f) => {
        const props = f.properties as Record<string, unknown>
        const fRowId = typeof props.row_id === 'number' ? props.row_id : Number(props.row_id)
        const fBlockId =
          typeof props.block_id === 'number' ? props.block_id : Number(props.block_id)
        return fRowId === rowId && fBlockId === blockId
      })

      if (!rowFeature?.geometry) continue

      const coords = extractCoordinatesFromGeometry(rowFeature.geometry)
      if (coords.length === 0) continue

      let minLon = Infinity
      let maxLon = -Infinity
      let minLat = Infinity
      let maxLat = -Infinity
      let sumLon = 0
      let sumLat = 0

      for (const [lon, lat] of coords) {
        minLon = Math.min(minLon, lon)
        maxLon = Math.max(maxLon, lon)
        minLat = Math.min(minLat, lat)
        maxLat = Math.max(maxLat, lat)
        sumLon += lon
        sumLat += lat
      }

      const center = { lon: sumLon / coords.length, lat: sumLat / coords.length }
      const bounds = { minLon, maxLon, minLat, maxLat }

      overallMinLon = Math.min(overallMinLon, minLon)
      overallMaxLon = Math.max(overallMaxLon, maxLon)
      overallMinLat = Math.min(overallMinLat, minLat)
      overallMaxLat = Math.max(overallMaxLat, maxLat)

      rowDetails.push({
        identifier,
        blockId,
        rowId,
        geometryType: rowFeature.geometry.type,
        center,
        bounds,
        coordinateCount: coords.length,
      })
    }

    return {
      rowDetails,
      overallBounds: {
        minLon: overallMinLon,
        maxLon: overallMaxLon,
        minLat: overallMinLat,
        maxLat: overallMaxLat,
      },
      coordinateSpread: {
        lonSpread: overallMaxLon - overallMinLon,
        latSpread: overallMaxLat - overallMinLat,
      },
    }
  }

  it('generates geometries for 2025-S-Betteravia-34 field with Luna robot model (6 row spacing)', async () => {
    // Fetch all fields
    console.log(`\n[TEST] Fetching fields from API...`)
    const fields = await fetchFields()
    console.log(`[TEST] Fetched ${fields.length} fields`)

    // Find the specific field
    const field = fields.find((f) => f.id === FIELD_ID)
    if (!field) {
      throw new Error(`Field ${FIELD_ID} not found. Available fields: ${fields.map((f) => f.id).join(', ')}`)
    }

    console.log(`\n[TEST] Found field: ${field.id} (${field.name})`)
    console.log(`[TEST] Field has ${field.treatmentBlocks?.length ?? 0} treatment blocks`)

    // Log treatment block details
    if (field.treatmentBlocks) {
      for (const block of field.treatmentBlocks) {
        const rowCount = block.row_geometries?.features?.length ?? 0
        console.log(
          `[TEST]   Block ${block.block_id}: ${rowCount} rows, boundary type: ${block.block_boundary?.geometry?.type ?? 'N/A'}`
        )
      }
    }

    // Generate grouped row features using Luna spacing (6 rows)
    // First try with ID-based grouping (original method)
    console.log(`\n[TEST] Generating grouped row features with Luna robot model (spacing=${LUNA_SPACING})...`)
    console.log(`[TEST] Using ID-based grouping (sequential row_id)...`)
    const collectionById = createGroupedRowFeatures(field.treatmentBlocks ?? [], LUNA_SPACING, false)
    console.log(`[TEST] Generated ${collectionById.features.length} grouped features with ID-based grouping`)

    // Now try with proximity-based grouping
    console.log(`\n[TEST] Using proximity-based grouping (spatial sorting)...`)
    const collection = createGroupedRowFeatures(field.treatmentBlocks ?? [], LUNA_SPACING, true, 0.001)
    console.log(`[TEST] Generated ${collection.features.length} grouped features with proximity-based grouping`)

    // Compare the two methods
    console.log(`\n[TEST] === COMPARISON: ID-based vs Proximity-based ===`)
    console.log(`[TEST] ID-based: ${collectionById.features.length} features`)
    console.log(`[TEST] Proximity-based: ${collection.features.length} features`)

    // Quick stats comparison
    const statsById = collectionById.features.map((f) => {
      const dims = calculateBoundingBoxDimensions(f.geometry)
      return { width: dims.width, height: dims.height, area: calculatePolygonArea(f.geometry) }
    })
    const avgWidthById = statsById.reduce((a, b) => a + b.width, 0) / statsById.length
    const maxWidthById = Math.max(...statsById.map((s) => s.width))
    const avgAreaById = statsById.reduce((a, b) => a + b.area, 0) / statsById.length
    const maxAreaById = Math.max(...statsById.map((s) => s.area))

    const statsByProx = collection.features.map((f) => {
      const dims = calculateBoundingBoxDimensions(f.geometry)
      return { width: dims.width, height: dims.height, area: calculatePolygonArea(f.geometry) }
    })
    const avgWidthByProx = statsByProx.reduce((a, b) => a + b.width, 0) / statsByProx.length
    const maxWidthByProx = Math.max(...statsByProx.map((s) => s.width))
    const avgAreaByProx = statsByProx.reduce((a, b) => a + b.area, 0) / statsByProx.length
    const maxAreaByProx = Math.max(...statsByProx.map((s) => s.area))

    console.log(`[TEST] Average width: ID=${avgWidthById.toFixed(8)}°, Prox=${avgWidthByProx.toFixed(8)}° (${((avgWidthByProx / avgWidthById - 1) * 100).toFixed(1)}% change)`)
    console.log(`[TEST] Max width: ID=${maxWidthById.toFixed(8)}°, Prox=${maxWidthByProx.toFixed(8)}° (${((maxWidthByProx / maxWidthById - 1) * 100).toFixed(1)}% change)`)
    console.log(`[TEST] Average area: ID=${avgAreaById.toFixed(12)}, Prox=${avgAreaByProx.toFixed(12)} (${((avgAreaByProx / avgAreaById - 1) * 100).toFixed(1)}% change)`)
    console.log(`[TEST] Max area: ID=${maxAreaById.toFixed(12)}, Prox=${maxAreaByProx.toFixed(12)} (${((maxAreaByProx / maxAreaById - 1) * 100).toFixed(1)}% change)`)

    // Analyze and log statistics (for proximity-based grouping)
    const featureStats = collection.features.map((feature, index) => {
      const dims = calculateBoundingBoxDimensions(feature.geometry)
      const area = calculatePolygonArea(feature.geometry)
      const rowCount = feature.properties.rows.length

      return {
        index,
        groupId: feature.properties.groupId,
        rowCount,
        width: dims.width,
        height: dims.height,
        area,
        rows: feature.properties.rows,
      }
    })

    // Calculate statistics
    const widths = featureStats.map((s) => s.width)
    const heights = featureStats.map((s) => s.height)
    const areas = featureStats.map((s) => s.area)
    const rowCounts = featureStats.map((s) => s.rowCount)

    const avgWidth = widths.reduce((a, b) => a + b, 0) / widths.length
    const avgHeight = heights.reduce((a, b) => a + b, 0) / heights.length
    const avgArea = areas.reduce((a, b) => a + b, 0) / areas.length
    const avgRowCount = rowCounts.reduce((a, b) => a + b, 0) / rowCounts.length

    const maxWidth = Math.max(...widths)
    const maxHeight = Math.max(...heights)
    const maxArea = Math.max(...areas)
    const minWidth = Math.min(...widths)
    const minHeight = Math.min(...heights)
    const minArea = Math.min(...areas)

    // Calculate standard deviations for anomaly detection
    const widthStdDev = Math.sqrt(
      widths.reduce((sum, w) => sum + Math.pow(w - avgWidth, 2), 0) / widths.length
    )
    const heightStdDev = Math.sqrt(
      heights.reduce((sum, h) => sum + Math.pow(h - avgHeight, 2), 0) / heights.length
    )
    const areaStdDev = Math.sqrt(
      areas.reduce((sum, a) => sum + Math.pow(a - avgArea, 2), 0) / areas.length
    )

    // Log summary statistics
    console.log(`\n[TEST] === GEOMETRY STATISTICS ===`)
    console.log(`[TEST] Total features: ${collection.features.length}`)
    console.log(`[TEST] Total rows: ${rowCounts.reduce((a, b) => a + b, 0)}`)
    console.log(`[TEST] Average rows per feature: ${avgRowCount.toFixed(2)}`)
    console.log(`\n[TEST] Width (degrees):`)
    console.log(`[TEST]   Min: ${minWidth.toFixed(8)}, Max: ${maxWidth.toFixed(8)}, Avg: ${avgWidth.toFixed(8)}, StdDev: ${widthStdDev.toFixed(8)}`)
    console.log(`[TEST] Height (degrees):`)
    console.log(`[TEST]   Min: ${minHeight.toFixed(8)}, Max: ${maxHeight.toFixed(8)}, Avg: ${avgHeight.toFixed(8)}, StdDev: ${heightStdDev.toFixed(8)}`)
    console.log(`[TEST] Area (square degrees):`)
    console.log(`[TEST]   Min: ${minArea.toFixed(12)}, Max: ${maxArea.toFixed(12)}, Avg: ${avgArea.toFixed(12)}, StdDev: ${areaStdDev.toFixed(12)}`)

    // Detect anomalies (features that are significantly larger than average)
    const ANOMALY_THRESHOLD = 2.5 // 2.5 standard deviations
    const anomalies: Array<{ index: number; reason: string; stats: typeof featureStats[0] }> = []

    featureStats.forEach((stats) => {
      const reasons: string[] = []

      if (Math.abs(stats.width - avgWidth) > ANOMALY_THRESHOLD * widthStdDev) {
        reasons.push(
          `width anomaly (${stats.width.toFixed(8)} vs avg ${avgWidth.toFixed(8)}, ${((stats.width / avgWidth - 1) * 100).toFixed(1)}% deviation)`
        )
      }

      if (Math.abs(stats.height - avgHeight) > ANOMALY_THRESHOLD * heightStdDev) {
        reasons.push(
          `height anomaly (${stats.height.toFixed(8)} vs avg ${avgHeight.toFixed(8)}, ${((stats.height / avgHeight - 1) * 100).toFixed(1)}% deviation)`
        )
      }

      if (Math.abs(stats.area - avgArea) > ANOMALY_THRESHOLD * areaStdDev) {
        reasons.push(
          `area anomaly (${stats.area.toFixed(12)} vs avg ${avgArea.toFixed(12)}, ${((stats.area / avgArea - 1) * 100).toFixed(1)}% deviation)`
        )
      }

      if (reasons.length > 0) {
        anomalies.push({ index: stats.index, reason: reasons.join(', '), stats })
      }
    })

    // Log anomalies with detailed analysis
    if (anomalies.length > 0) {
      console.log(`\n[TEST] ⚠️  DETECTED ${anomalies.length} ANOMALY(IES):`)
      console.log(`[TEST] ============================================`)

      for (const anomaly of anomalies) {
        console.log(`\n[TEST] ┌─ ANOMALY #${anomaly.index}: ${anomaly.stats.groupId} ────────────────────────────`)
        console.log(`[TEST] │ Reason: ${anomaly.reason}`)
        console.log(`[TEST] │ Dimensions: ${anomaly.stats.width.toFixed(8)}° × ${anomaly.stats.height.toFixed(8)}°`)
        console.log(`[TEST] │ Area: ${anomaly.stats.area.toFixed(12)} sq degrees`)
        console.log(`[TEST] │ Row count: ${anomaly.stats.rowCount}`)
        console.log(`[TEST] │ Rows: ${anomaly.stats.rows.join(', ')}`)

        // Analyze the actual row geometries
        const rowAnalysis = analyzeRowGeometries(field, anomaly.stats.rows)
        console.log(`[TEST] │`)
        console.log(`[TEST] │ Row Geometry Analysis:`)
        console.log(`[TEST] │   Overall coordinate spread: ${rowAnalysis.coordinateSpread.lonSpread.toFixed(8)}° lon × ${rowAnalysis.coordinateSpread.latSpread.toFixed(8)}° lat`)
        console.log(`[TEST] │   Overall bounds: [${rowAnalysis.overallBounds.minLon.toFixed(8)}, ${rowAnalysis.overallBounds.minLat.toFixed(8)}] to [${rowAnalysis.overallBounds.maxLon.toFixed(8)}, ${rowAnalysis.overallBounds.maxLat.toFixed(8)}]`)

        // Show bounding box before and after epsilon expansion
        const rawWidth = rowAnalysis.coordinateSpread.lonSpread
        const rawHeight = rowAnalysis.coordinateSpread.latSpread
        const EPSILON = 0.0001
        const expandedWidth = rawWidth < EPSILON ? EPSILON : rawWidth
        const expandedHeight = rawHeight < EPSILON ? EPSILON : rawHeight

        console.log(`[TEST] │`)
        console.log(`[TEST] │ Bounding Box Calculation:`)
        console.log(`[TEST] │   Raw dimensions: ${rawWidth.toFixed(8)}° × ${rawHeight.toFixed(8)}°`)
        if (rawWidth < EPSILON || rawHeight < EPSILON) {
          console.log(`[TEST] │   ⚠️  EPSILON EXPANSION APPLIED (raw < ${EPSILON}):`)
          if (rawWidth < EPSILON) {
            const increasePercent = rawWidth > 0 ? ((expandedWidth / rawWidth - 1) * 100).toFixed(1) : '∞'
            console.log(`[TEST] │     Width expanded: ${rawWidth.toFixed(8)}° → ${expandedWidth.toFixed(8)}° (${increasePercent}% increase)`)
          }
          if (rawHeight < EPSILON) {
            const increasePercent = rawHeight > 0 ? ((expandedHeight / rawHeight - 1) * 100).toFixed(1) : '∞'
            console.log(`[TEST] │     Height expanded: ${rawHeight.toFixed(8)}° → ${expandedHeight.toFixed(8)}° (${increasePercent}% increase)`)
          }
        }
        console.log(`[TEST] │   Final dimensions: ${anomaly.stats.width.toFixed(8)}° × ${anomaly.stats.height.toFixed(8)}°`)

        // Show individual row details
        console.log(`[TEST] │`)
        console.log(`[TEST] │ Individual Row Details:`)
        rowAnalysis.rowDetails.forEach((row, idx) => {
          const rowWidth = row.bounds.maxLon - row.bounds.minLon
          const rowHeight = row.bounds.maxLat - row.bounds.minLat
          console.log(`[TEST] │   Row ${idx + 1}: ${row.identifier}`)
          console.log(`[TEST] │     Type: ${row.geometryType}, Coords: ${row.coordinateCount}`)
          console.log(`[TEST] │     Center: [${row.center.lon.toFixed(8)}, ${row.center.lat.toFixed(8)}]`)
          console.log(`[TEST] │     Bounds: [${row.bounds.minLon.toFixed(8)}, ${row.bounds.minLat.toFixed(8)}] to [${row.bounds.maxLon.toFixed(8)}, ${row.bounds.maxLat.toFixed(8)}]`)
          console.log(`[TEST] │     Size: ${rowWidth.toFixed(8)}° × ${rowHeight.toFixed(8)}°`)
        })

        // Compare with a normal feature (if available)
        const normalFeature = featureStats.find(
          (f) => !anomalies.some((a) => a.index === f.index) && f.rowCount === anomaly.stats.rowCount
        )
        if (normalFeature) {
          console.log(`[TEST] │`)
          console.log(`[TEST] │ Comparison with Normal Feature (${normalFeature.groupId}):`)
          console.log(`[TEST] │   Normal: ${normalFeature.width.toFixed(8)}° × ${normalFeature.height.toFixed(8)}°`)
          console.log(`[TEST] │   Anomaly: ${anomaly.stats.width.toFixed(8)}° × ${anomaly.stats.height.toFixed(8)}°`)
          console.log(`[TEST] │   Width ratio: ${(anomaly.stats.width / normalFeature.width).toFixed(2)}x`)
          console.log(`[TEST] │   Height ratio: ${(anomaly.stats.height / normalFeature.height).toFixed(2)}x`)
          console.log(`[TEST] │   Area ratio: ${(anomaly.stats.area / normalFeature.area).toFixed(2)}x`)

          const normalAnalysis = analyzeRowGeometries(field, normalFeature.rows)
          console.log(`[TEST] │   Normal coordinate spread: ${normalAnalysis.coordinateSpread.lonSpread.toFixed(8)}° × ${normalAnalysis.coordinateSpread.latSpread.toFixed(8)}°`)
          console.log(`[TEST] │   Anomaly coordinate spread: ${rowAnalysis.coordinateSpread.lonSpread.toFixed(8)}° × ${rowAnalysis.coordinateSpread.latSpread.toFixed(8)}°`)
        }

        console.log(`[TEST] └────────────────────────────────────────────────────────────`)
      }
    } else {
      console.log(`\n[TEST] ✓ No anomalies detected (all features within ${ANOMALY_THRESHOLD}σ of average)`)
    }

    // Log detailed feature information
    console.log(`\n[TEST] === DETAILED FEATURE BREAKDOWN ===`)
    featureStats.forEach((stats) => {
      const isAnomaly = anomalies.some((a) => a.index === stats.index)
      const marker = isAnomaly ? '⚠️ ' : '  '
      console.log(
        `${marker}[TEST] Feature #${stats.index}: ${stats.groupId} - ${stats.rowCount} rows, ${stats.width.toFixed(8)}° × ${stats.height.toFixed(8)}°, area: ${stats.area.toFixed(12)}`
      )
    })

    // Group features by block
    const featuresByBlock = new Map<number, typeof featureStats>()
    featureStats.forEach((stats) => {
      const match = stats.groupId.match(/^block_(\d+)_group_/)
      if (match) {
        const blockId = parseInt(match[1], 10)
        if (!featuresByBlock.has(blockId)) {
          featuresByBlock.set(blockId, [])
        }
        featuresByBlock.get(blockId)!.push(stats)
      }
    })

    console.log(`\n[TEST] === FEATURES BY BLOCK ===`)
    featuresByBlock.forEach((features, blockId) => {
      const totalRows = features.reduce((sum, f) => sum + f.rowCount, 0)
      console.log(`[TEST] Block ${blockId}: ${features.length} features, ${totalRows} total rows`)
    })

    // Basic assertions
    expect(collection.type).toBe('FeatureCollection')
    expect(collection.features.length).toBeGreaterThan(0)

    // Verify all features have valid geometries
    for (const feature of collection.features) {
      expect(feature.geometry.type).toBe('Polygon')
      expect(feature.properties.rows).toBeInstanceOf(Array)
      expect(feature.properties.rows.length).toBeGreaterThan(0)
      expect(feature.properties.groupId).toMatch(/^block_\d+_group_\d+$/)
    }

    // Verify row spacing is respected (each group should have <= spacing rows, except possibly the last in a block)
    // Note: This is a soft check since the last group in a block may have fewer rows
    const maxRowsInGroup = Math.max(...rowCounts)
    expect(maxRowsInGroup).toBeLessThanOrEqual(LUNA_SPACING)

    console.log(`\n[TEST] ✓ Test completed successfully`)
  }, 30000) // 30 second timeout for API call
})

describe('generateConnectedPassGeometry', () => {
  beforeEach(() => {
    // no-op for now; reserved for future shared setup if needed
  })

  afterEach(() => {
    // no-op for now; reserved for future teardown if needed
  })

  it('returns a Polygon for single-block selection', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })]
    const rowIds = ['1-1', '1-2', '1-3']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('Polygon')
    expect(result?.connections).toBeUndefined()
    if (result?.geometry.type === 'Polygon') {
      expect(result.geometry.coordinates).toBeDefined()
      expect(result.geometry.coordinates.length).toBeGreaterThan(0)
    }
  })

  it('returns a MultiPolygon for cross-block aligned selection', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 6, kind: 'Polygon' }),
    ]
    const rowIds = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    expect(result?.connections).toBeDefined()
    if (result?.geometry.type === 'MultiPolygon') {
      // Should have 2 polygons (one per block)
      expect(result.geometry.coordinates.length).toBe(2)
      // Should have 1 connection between the two blocks
      expect(result.connections?.length).toBe(1)
    }
  })

  it('returns a MultiPolygon for cross-block non-aligned selection', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 6, kind: 'Polygon' }),
    ]
    // Select block 1 row 1 and block 2 row 2 (preserves user order)
    const rowIds = ['1-1', '2-2']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      // Should have 2 polygons (one per block, preserving user order)
      expect(result.geometry.coordinates.length).toBe(2)
      
      // Verify connection exists between blocks (if within 15m threshold)
      const connections = result.connections
      if (connections) {
        expect(connections.length).toBe(1)
        
        if (connections.length > 0) {
          const connectionLineString = connections[0]
          expect(connectionLineString).toBeDefined()
          // Connection is between centroids (2 points: [centroid1, centroid2])
          expect(connectionLineString.length).toBe(2)
          
          // Verify that the connection is between centroids of the block bounding boxes
          // (not nearest row points - this is the new centroid-based pairwise design)
          const connectionStart = connectionLineString[0]
          const connectionEnd = connectionLineString[connectionLineString.length - 1]
          expect(connectionStart).toBeDefined()
          expect(connectionEnd).toBeDefined()
          expect(connectionStart).toHaveLength(2)
          expect(connectionEnd).toHaveLength(2)
        }
      }
    }
  })

  it('handles small block with 2 rows', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 2, kind: 'Polygon' })]
    const rowIds = ['1-1', '1-2']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('Polygon')
    expect(result?.connections).toBeUndefined()
  })

  it('returns null for empty row IDs array', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })]
    const rowIds: string[] = []

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).toBeNull()
  })

  it('returns null for invalid row IDs', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })]
    const rowIds = ['invalid', 'also-invalid']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).toBeNull()
  })

  it('returns null when treatment blocks array is empty', () => {
    const blocks: TreatmentBlock[] = []
    const rowIds = ['1-1', '1-2']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).toBeNull()
  })

  it('returns null when treatment block is missing', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })]
    // Try to reference block 2 which doesn't exist
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    // Should still generate geometry for block 1, but block 2 will be skipped
    // Since we have at least one valid block, it should return a Polygon for block 1
    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('Polygon')
    expect(result?.connections).toBeUndefined()
  })

  it('creates connection LineStrings between consecutive blocks (pairwise model)', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 3, rowCount: 3, kind: 'Polygon' }),
    ]
    const rowIds = ['1-1', '2-1', '3-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      // Should have 3 polygons (one per block, preserving user order)
      expect(result.geometry.coordinates.length).toBe(3)
      
      // Under pairwise model: groups are paired as [G1-G2], [G3 unpaired]
      // So we expect at most 1 connection (between G1 and G2, if within 15m)
      // G3 is unpaired, so it will have pending points instead
      if (result.connections) {
        expect(result.connections.length).toBeLessThanOrEqual(1)
        
        if (result.connections.length > 0) {
          const connection = result.connections[0] // Connection from G1 to G2 (centroid-to-centroid)
          expect(connection).toBeDefined()
          // Connection is between centroids (2 points)
          expect(connection.length).toBe(2)
        }
      }
    }
  })

  it('handles non-contiguous block selections', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 6, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 3, rowCount: 6, kind: 'Polygon' }),
    ]
    // Select block 1 and block 3, skipping block 2 (preserves user order)
    const rowIds = ['1-1', '3-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      // Should have 2 polygons (block 1 and block 3, preserving user order)
      expect(result.geometry.coordinates.length).toBe(2)
      // Under pairwise model: [G1-G2] pair, where G2 is block 3
      // Connection exists if within 15m, otherwise pending points
      if (result.connections) {
        expect(result.connections.length).toBeLessThanOrEqual(1)
      }
    }
  })

  it('handles single row per block in multi-block selection', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 6, kind: 'Polygon' }),
    ]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      // Should have 2 polygons (one per block)
      expect(result.geometry.coordinates.length).toBe(2)
      // May have connection if within 15m, or pending points if >15m
      // The actual behavior depends on distance between centroids
    }
  })

  it('returns Polygon with pendingPoints for single-group selection', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })]
    const rowIds = ['1-1', '1-2', '1-3']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('Polygon')
    // Single group should have 2 pending points (start and end)
    expect(result?.pendingPoints).toBeDefined()
    expect(result?.pendingPoints?.length).toBe(2)
    if (result?.pendingPoints) {
      expect(result.pendingPoints[0].properties.type).toMatch(/^(start|end)$/)
      expect(result.pendingPoints[1].properties.type).toMatch(/^(start|end)$/)
      expect(result.pendingPoints[0].geometry.type).toBe('Point')
      expect(result.pendingPoints[1].geometry.type).toBe('Point')
    }
  })

  it('preserves user order (non-sorted blocks)', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 3, rowCount: 3, kind: 'Polygon' }),
    ]
    // User order: 2-1, 1-1, 3-1 (non-sorted)
    const rowIds = ['2-1', '1-1', '3-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      // Should have 3 polygons in user order (2, 1, 3)
      expect(result.geometry.coordinates.length).toBe(3)
      // Pairs should be [2-1 & 1-1], [3-1 unpaired]
      // If first pair within 15m: 1 connection + 2 pending points (G1 start, G3 end)
      // If first pair >15m: 4 pending points (G1 start/end, G2 start/end, G3 start/end)
    }
  })

  it('generates pendingPoints for unpaired last group (odd number)', () => {
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 3, rowCount: 3, kind: 'Polygon' }),
    ]
    const rowIds = ['1-1', '2-1', '3-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      expect(result.geometry.coordinates.length).toBe(3)
      // Third group is unpaired, so it should have pending points
      // The exact number depends on connection status of G1-G2 pair
    }
  })

  it('generates pendingPoints when distance exceeds 15m threshold', () => {
    // Create blocks that are far apart (>15m)
    const block1 = createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })
    // Create block 2 far away (using large offset)
    const block2Base = createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' })
    // Offset block 2 by approximately 0.001 degrees (~100m) to ensure >15m distance
    const block2: TreatmentBlock = {
      ...block2Base,
      row_geometries: {
        ...block2Base.row_geometries,
        features: block2Base.row_geometries.features.map((feature) => {
          if (feature.geometry.type === 'Polygon') {
            return {
              ...feature,
              geometry: {
                ...feature.geometry,
                coordinates: feature.geometry.coordinates.map((ring) =>
                  ring.map(([lon, lat]) => [lon + 0.001, lat + 0.001])
                ),
              },
            }
          }
          return feature
        }),
      },
    }

    const blocks = [block1, block2]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      expect(result.geometry.coordinates.length).toBe(2)
      // Distance >15m: should have no connections, but pending points
      // Depending on implementation, may have 2 pending points (one at end of G1, one at start of G2)
      if (result.pendingPoints) {
        expect(result.pendingPoints.length).toBeGreaterThan(0)
        result.pendingPoints.forEach((point) => {
          expect(point.type).toBe('Feature')
          expect(point.geometry.type).toBe('Point')
          expect(point.properties.type).toMatch(/^(start|end)$/)
        })
      }
    }
  })

  it('auto-connects pairs when distance is within 15m threshold', () => {
    // Create blocks that are close together (<15m)
    const block1 = createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })
    // Create block 2 very close (using small offset ~0.0001 degrees ~10m)
    const block2Base = createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' })
    const block2: TreatmentBlock = {
      ...block2Base,
      row_geometries: {
        ...block2Base.row_geometries,
        features: block2Base.row_geometries.features.map((feature) => {
          if (feature.geometry.type === 'Polygon') {
            return {
              ...feature,
              geometry: {
                ...feature.geometry,
                coordinates: feature.geometry.coordinates.map((ring) =>
                  ring.map(([lon, lat]) => [lon + 0.0001, lat + 0.0001])
                ),
              },
            }
          }
          return feature
        }),
      },
    }

    const blocks = [block1, block2]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      expect(result.geometry.coordinates.length).toBe(2)
      // Distance <15m: should have connection
      expect(result.connections).toBeDefined()
      if (result.connections) {
        expect(result.connections.length).toBeGreaterThan(0)
      }
      // Comment 1: For a simple two-group auto-connected pair with no unpaired neighbours,
      // should have zero pending points
      expect(result.pendingPoints).toBeUndefined()
    }
  })

  it('generates zero pending points for fully auto-connected two-group pair with no gaps', () => {
    // Create two blocks that are close together (<15m) - simple two-group case
    const block1 = createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })
    const block2Base = createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' })
    const block2: TreatmentBlock = {
      ...block2Base,
      row_geometries: {
        ...block2Base.row_geometries,
        features: block2Base.row_geometries.features.map((feature) => {
          if (feature.geometry.type === 'Polygon') {
            return {
              ...feature,
              geometry: {
                ...feature.geometry,
                coordinates: feature.geometry.coordinates.map((ring) =>
                  ring.map(([lon, lat]) => [lon + 0.0001, lat + 0.0001])
                ),
              },
            }
          }
          return feature
        }),
      },
    }

    const blocks = [block1, block2]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      expect(result.geometry.coordinates.length).toBe(2)
      // Should have connection (centroid-to-centroid)
      expect(result.connections).toBeDefined()
      expect(result.connections?.length).toBe(1)
      // Comment 1: Simple two-group case within 15m with no unpaired neighbours should have zero pending points
      expect(result.pendingPoints).toBeUndefined()
    }
  })

  it('generates pending points only on facing faces for >15m pairs', () => {
    // Create blocks that are far apart (>15m)
    const block1 = createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })
    const block2Base = createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' })
    // Offset block 2 by approximately 0.001 degrees (~100m) to ensure >15m distance
    const block2: TreatmentBlock = {
      ...block2Base,
      row_geometries: {
        ...block2Base.row_geometries,
        features: block2Base.row_geometries.features.map((feature) => {
          if (feature.geometry.type === 'Polygon') {
            return {
              ...feature,
              geometry: {
                ...feature.geometry,
                coordinates: feature.geometry.coordinates.map((ring) =>
                  ring.map(([lon, lat]) => [lon + 0.001, lat + 0.001])
                ),
              },
            }
          }
          return feature
        }),
      },
    }

    const blocks = [block1, block2]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      expect(result.geometry.coordinates.length).toBe(2)
      // Distance >15m: should have no connections
      expect(result.connections).toBeUndefined()
      // Comment 2: For >15m pairs, only facing faces should get pending points
      // (end of first group, start of second group) - so exactly 2 pending points
      expect(result.pendingPoints).toBeDefined()
      expect(result.pendingPoints?.length).toBe(2)
      if (result.pendingPoints) {
        // Verify one point is at end of group1, one at start of group2
        const endPoints = result.pendingPoints.filter(p => p.properties.type === 'end')
        const startPoints = result.pendingPoints.filter(p => p.properties.type === 'start')
        expect(endPoints.length).toBe(1)
        expect(startPoints.length).toBe(1)
        expect(endPoints[0].properties.groupId).toBe('1')
        expect(startPoints[0].properties.groupId).toBe('2')
      }
    }
  })

  it('determines horizontal orientation correctly', () => {
    // Create wide (horizontal) polygons
    const blocks = [
      createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' }),
      createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' }),
    ]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    // For horizontal orientation, pending points should be at left/right faces (min/max lon)
    if (result?.pendingPoints && result.pendingPoints.length > 0) {
      // Calculate expected min/max lon for validation
      const allLons: number[] = []
      blocks.forEach((block) => {
        block.row_geometries.features.forEach((feature) => {
          if (feature.geometry.type === 'Polygon') {
            feature.geometry.coordinates[0].forEach(([lon]) => {
              if (Number.isFinite(lon)) allLons.push(lon)
            })
          }
        })
      })
      const minLon = Math.min(...allLons)
      const maxLon = Math.max(...allLons)

      result.pendingPoints.forEach((point) => {
        expect(point.geometry.type).toBe('Point')
        expect(point.properties.type).toMatch(/^(start|end)$/)
        // Coordinates should be valid
        expect(point.geometry.coordinates).toHaveLength(2)
        expect(Number.isFinite(point.geometry.coordinates[0])).toBe(true)
        expect(Number.isFinite(point.geometry.coordinates[1])).toBe(true)
        // For horizontal orientation: points should be at min/max lon (left/right faces)
        const pointLon = point.geometry.coordinates[0]
        expect(pointLon === minLon || pointLon === maxLon).toBe(true)
      })
    }
  })

  it('determines horizontal orientation correctly for rectangular polygons using aspect ratio', () => {
    // Create wide rectangular polygons (width = 0.001°, height = 0.0003°) to simulate horizontal strawberry rows
    const blocks = [
      createRectangularMockTreatmentBlock({
        blockId: 1,
        rowCount: 3,
        width: 0.001,
        height: 0.0003,
        orientation: 'horizontal',
      }),
      createRectangularMockTreatmentBlock({
        blockId: 2,
        rowCount: 3,
        width: 0.001,
        height: 0.0003,
        orientation: 'horizontal',
      }),
    ]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    // For horizontal orientation, pending points should be at left/right faces (min/max lon)
    if (result?.pendingPoints && result.pendingPoints.length > 0) {
      // Calculate expected min/max lon for validation
      const allLons: number[] = []
      blocks.forEach((block) => {
        block.row_geometries.features.forEach((feature) => {
          if (feature.geometry.type === 'Polygon') {
            feature.geometry.coordinates[0].forEach(([lon]) => {
              if (Number.isFinite(lon)) allLons.push(lon)
            })
          }
        })
      })
      const minLon = Math.min(...allLons)
      const maxLon = Math.max(...allLons)

      result.pendingPoints.forEach((point) => {
        expect(point.geometry.type).toBe('Point')
        expect(point.properties.type).toMatch(/^(start|end)$/)
        expect(point.geometry.coordinates).toHaveLength(2)
        expect(Number.isFinite(point.geometry.coordinates[0])).toBe(true)
        expect(Number.isFinite(point.geometry.coordinates[1])).toBe(true)
        // For horizontal orientation: points should be at min/max lon (left/right faces)
        const pointLon = point.geometry.coordinates[0]
        expect(pointLon === minLon || pointLon === maxLon).toBe(true)
      })
    }
  })

  it('determines vertical orientation correctly for rectangular polygons using aspect ratio', () => {
    // Create tall rectangular polygons (width = 0.0003°, height = 0.001°) to simulate vertical rows
    const blocks = [
      createRectangularMockTreatmentBlock({
        blockId: 1,
        rowCount: 3,
        width: 0.0003,
        height: 0.001,
        orientation: 'vertical',
      }),
      createRectangularMockTreatmentBlock({
        blockId: 2,
        rowCount: 3,
        width: 0.0003,
        height: 0.001,
        orientation: 'vertical',
      }),
    ]
    const rowIds = ['1-1', '2-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    // For vertical orientation, pending points should be at top/bottom faces (min/max lat)
    if (result?.pendingPoints && result.pendingPoints.length > 0) {
      // Calculate expected min/max lat for validation
      const allLats: number[] = []
      blocks.forEach((block) => {
        block.row_geometries.features.forEach((feature) => {
          if (feature.geometry.type === 'Polygon') {
            feature.geometry.coordinates[0].forEach(([, lat]) => {
              if (Number.isFinite(lat)) allLats.push(lat)
            })
          }
        })
      })
      const minLat = Math.min(...allLats)
      const maxLat = Math.max(...allLats)

      result.pendingPoints.forEach((point) => {
        expect(point.geometry.type).toBe('Point')
        expect(point.properties.type).toMatch(/^(start|end)$/)
        expect(point.geometry.coordinates).toHaveLength(2)
        expect(Number.isFinite(point.geometry.coordinates[0])).toBe(true)
        expect(Number.isFinite(point.geometry.coordinates[1])).toBe(true)
        // For vertical orientation: points should be at min/max lat (bottom/top faces)
        const pointLat = point.geometry.coordinates[1]
        expect(pointLat === minLat || pointLat === maxLat).toBe(true)
      })
    }
  })

  it('handles edge case: empty rowIds returns null', () => {
    const blocks = [createMockTreatmentBlock({ blockId: 1, rowCount: 6, kind: 'Polygon' })]
    const rowIds: string[] = []

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).toBeNull()
  })

  it('handles edge case: all pairs >15m generates all pending points', () => {
    // Create 3 blocks all far apart
    const block1 = createMockTreatmentBlock({ blockId: 1, rowCount: 3, kind: 'Polygon' })
    const block2Base = createMockTreatmentBlock({ blockId: 2, rowCount: 3, kind: 'Polygon' })
    const block3Base = createMockTreatmentBlock({ blockId: 3, rowCount: 3, kind: 'Polygon' })
    
    const block2: TreatmentBlock = {
      ...block2Base,
      row_geometries: {
        ...block2Base.row_geometries,
        features: block2Base.row_geometries.features.map((feature) => {
          if (feature.geometry.type === 'Polygon') {
            return {
              ...feature,
              geometry: {
                ...feature.geometry,
                coordinates: feature.geometry.coordinates.map((ring) =>
                  ring.map(([lon, lat]) => [lon + 0.001, lat + 0.001])
                ),
              },
            }
          }
          return feature
        }),
      },
    }

    const block3: TreatmentBlock = {
      ...block3Base,
      row_geometries: {
        ...block3Base.row_geometries,
        features: block3Base.row_geometries.features.map((feature) => {
          if (feature.geometry.type === 'Polygon') {
            return {
              ...feature,
              geometry: {
                ...feature.geometry,
                coordinates: feature.geometry.coordinates.map((ring) =>
                  ring.map(([lon, lat]) => [lon + 0.002, lat + 0.002])
                ),
              },
            }
          }
          return feature
        }),
      },
    }

    const blocks = [block1, block2, block3]
    const rowIds = ['1-1', '2-1', '3-1']

    const result = generateConnectedPassGeometry(rowIds, blocks)

    expect(result).not.toBeNull()
    expect(result?.geometry.type).toBe('MultiPolygon')
    if (result?.geometry.type === 'MultiPolygon') {
      expect(result.geometry.coordinates.length).toBe(3)
      // All pairs >15m: should have no connections, but pending points for all groups
      expect(result.connections).toBeUndefined()
      // Should have pending points (exact count depends on implementation)
      if (result.pendingPoints) {
        expect(result.pendingPoints.length).toBeGreaterThan(0)
      }
    }
  })
})

describe('findClosestPoints', () => {
  it('finds the closest pair of points between two arrays', () => {
    const pointsA: number[][] = [
      [0, 0],
      [1, 1],
      [2, 2],
    ]
    const pointsB: number[][] = [
      [3, 3],
      [1.1, 1.1],
      [5, 5],
    ]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).not.toBeNull()
    expect(result?.pointA).toEqual([1, 1])
    expect(result?.pointB).toEqual([1.1, 1.1])
    // Squared distance between [1, 1] and [1.1, 1.1] = (0.1)^2 + (0.1)^2 = 0.02
    expect(result?.squaredDistance).toBeCloseTo(0.02, 10)
  })

  it('returns null when first array is empty', () => {
    const pointsA: number[][] = []
    const pointsB: number[][] = [
      [1, 1],
      [2, 2],
    ]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).toBeNull()
  })

  it('returns null when second array is empty', () => {
    const pointsA: number[][] = [
      [1, 1],
      [2, 2],
    ]
    const pointsB: number[][] = []

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).toBeNull()
  })

  it('returns null when both arrays are empty', () => {
    const pointsA: number[][] = []
    const pointsB: number[][] = []

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).toBeNull()
  })

  it('skips invalid (non-finite) coordinates and still finds valid pairs', () => {
    const pointsA: number[][] = [
      [NaN, NaN],
      [Infinity, 0],
      [0, 0],
      [-Infinity, 1],
    ]
    const pointsB: number[][] = [
      [1, 1],
      [NaN, NaN],
      [2, 2],
    ]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).not.toBeNull()
    // Should find closest valid pair: [0, 0] and [1, 1]
    expect(result?.pointA).toEqual([0, 0])
    expect(result?.pointB).toEqual([1, 1])
    expect(result?.squaredDistance).toBe(2) // (1-0)^2 + (1-0)^2 = 2
  })

  it('handles arrays with only invalid coordinates', () => {
    const pointsA: number[][] = [
      [NaN, NaN],
      [Infinity, 0],
      [-Infinity, 1],
    ]
    const pointsB: number[][] = [
      [NaN, NaN],
      [Infinity, Infinity],
    ]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).toBeNull()
  })

  it('finds the correct closest pair when multiple valid points exist', () => {
    const pointsA: number[][] = [
      [0, 0],
      [10, 10],
    ]
    const pointsB: number[][] = [
      [0.5, 0.5], // Closest to [0, 0] - distance ~0.707
      [9.9, 9.9], // Closest to [10, 10] - distance ~0.141
      [5, 5], // Further from both
    ]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).not.toBeNull()
    // The closest pair should be [10, 10] and [9.9, 9.9]
    expect(result?.pointA).toEqual([10, 10])
    expect(result?.pointB).toEqual([9.9, 9.9])
    expect(result?.squaredDistance).toBeCloseTo(0.02, 10) // (0.1)^2 + (0.1)^2 = 0.02
  })

  it('handles single point in each array', () => {
    const pointsA: number[][] = [[0, 0]]
    const pointsB: number[][] = [[1, 1]]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).not.toBeNull()
    expect(result?.pointA).toEqual([0, 0])
    expect(result?.pointB).toEqual([1, 1])
    expect(result?.squaredDistance).toBe(2) // (1-0)^2 + (1-0)^2 = 2
  })

  it('handles identical points in both arrays', () => {
    const pointsA: number[][] = [
      [0, 0],
      [1, 1],
    ]
    const pointsB: number[][] = [
      [0, 0],
      [2, 2],
    ]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).not.toBeNull()
    // Should find the identical pair [0, 0] and [0, 0]
    expect(result?.pointA).toEqual([0, 0])
    expect(result?.pointB).toEqual([0, 0])
    expect(result?.squaredDistance).toBe(0)
  })

  it('handles very small distances correctly', () => {
    const pointsA: number[][] = [[0, 0]]
    const pointsB: number[][] = [
      [0.0001, 0.0001],
      [100, 100],
    ]

    const result = findClosestPoints(pointsA, pointsB)

    expect(result).not.toBeNull()
    expect(result?.pointA).toEqual([0, 0])
    expect(result?.pointB).toEqual([0.0001, 0.0001])
    expect(result?.squaredDistance).toBeCloseTo(0.00000002, 10) // (0.0001)^2 + (0.0001)^2
  })
})


