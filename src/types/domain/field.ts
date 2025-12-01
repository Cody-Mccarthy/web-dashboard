import type {
  FieldInfoData,
  TreatmentBlock,
  FieldMetadata,
  GeoFeatureCollectionWithGeneralGeometry,
} from '@/types/api/fields'

/**
 * Field Domain Model
 * 
 * This is the normalized domain model for fields. It's designed to be compatible
 * with the `Source` interface for backward compatibility. The normalization happens
 * in the API layer (`services/fields/fields.api.ts`).
 * 
 * Additional properties beyond the basic `Source` interface provide field-specific
 * metadata for enhanced dashboard functionality.
 * 
 * The Field interface requires zone data with treatment blocks and field metadata.
 * All fields must include this structured zone information from the backend.
 */

/**
 * The Field interface extends the concept of Source with field-specific properties.
 * The core properties (id, name, bounds, minzoom, maxzoom) match the Source interface,
 * enabling Field objects to be used anywhere Source objects are expected.
 * This allows gradual migration from the sources API to the fields API.
 * 
 * The interface includes required zone properties (`treatmentBlocks` and `fieldMetadata`)
 * that provide structured zone data for map rendering and field analysis. Optional `zones`
 * provide access to additional zone GeoJSON FeatureCollections (parking, hazard, fuel, road, etc.)
 * preserved during normalization. Zone keys are dynamic and sourced from the backend payload.
 * Access zones via `field.zones?.parking` or similar.
 */
export interface Field {
  /** Matches the tile server field ID, normalized from API's `field_id` */
  id: string
  /** Human-readable field name, extracted from `field_info.field_name` */
  name: string
  /** Geographic bounds for map fitting, derived from `field_metadata.bounding_box` with pin-based fallback if invalid (delta scales with field acreage). Format: [west, south, east, north] */
  bounds?: [number, number, number, number]
  /** Zoom constraints for tile rendering, can be set based on field size */
  minzoom?: number
  /** Zoom constraints for tile rendering, can be set based on field size */
  maxzoom?: number
  /** Full field information for detailed views (optional to keep the interface lightweight) */
  fieldInfo?: FieldInfoData
  /** Simplified pin location for map markers */
  pin?: {
    longitude: number
    latitude: number
  }
  /** Whether the field is currently active */
  active?: boolean
  /** Field size in acres for display and calculations. Extracted from `field_metadata.field_acres` during normalization. */
  size?: number
  /** Treatment blocks containing block boundaries and row geometries for advanced map rendering. */
  treatmentBlocks: TreatmentBlock[]
  /** Field-level metadata containing field ID, acreage, and bounding box. */
  fieldMetadata: FieldMetadata
  /**
   * Additional zone FeatureCollections keyed by backend zone name (e.g. parking, hazard, fuel).
   * Excludes `treatment_blocks`, which is normalized into {@link treatmentBlocks}. Optional:
   * may be absent for legacy data or fields without extra zones.
   */
  zones?: Record<string, GeoFeatureCollectionWithGeneralGeometry>
}

/**
 * Future Extensibility Notes:
 * 
 * Additional properties can be added as needed:
 * - Robot assignments for operational views
 * - Treatment history for analytics
 * These can be added without breaking existing code.
 * 
 * Zone information is provided through the required `treatmentBlocks` and `fieldMetadata`
 * properties. Additional zone types can be added to the `ZonesData` interface in the API
 * types as needed.
 */

/**
 * Type guard for runtime checking (future implementation):
 * 
 * export function isField(obj: any): obj is Field {
 *   return obj && typeof obj.id === 'string' && 
 *          typeof obj.name === 'string' &&
 *          Array.isArray(obj.treatmentBlocks) &&
 *          obj.fieldMetadata !== undefined
 * }
 */


