import type { FieldMetadata, TreatmentBlock } from '@/types/api/fields'

/**
 * Lightweight field list item containing only essential metadata.
 * Used for initial field list display in FieldSelector without loading heavy zone data.
 * Full field details (with zones) are loaded on-demand via `useFieldDetailsQuery()`.
 */
export interface MinimalSource {
  id: string
  name: string
  active?: boolean
  size?: number
}

export interface Source {
  id: string
  name: string
  bounds?: [number, number, number, number]
  minzoom?: number
  maxzoom?: number
  pin?: {
    longitude: number
    latitude: number
  }
  /**
   * Optional treatment block data mirrored from the full `Field` domain model.
   * Consumers needing vector overlays should prefer accessing this via store selectors.
   */
  treatmentBlocks?: TreatmentBlock[]
  /**
   * Optional field-level metadata mirrored from the full `Field` domain model.
   * Exposed for map overlays and analytics that require acreage or bounding polygons.
   */
  fieldMetadata?: FieldMetadata
}

