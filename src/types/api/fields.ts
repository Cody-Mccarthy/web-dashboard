/**
 * Field API Types
 * 
 * These types match the backend Pydantic models exactly as defined in
 * `app/models/information_hub.py`. The API endpoint `/information_hub/fields`
 * returns an array of FieldData objects (not wrapped in a response object).
 * Field IDs match the tile server naming convention.
 * 
 * These types enforce the new nested zone structure. The old flat structure
 * (treatment, parking, hazard, fuel as top-level properties) is no longer supported.
 * 
 * @see Backend models in `app/models/information_hub.py`
 */

/**
 * Geographic point in GeoJSON format.
 * Represents a geographic point with longitude and latitude coordinates.
 */
export interface GeoPoint {
  /** Geometry type, should be 'Point' */
  type: 'Point'
  /** Tuple of [longitude, latitude] */
  coordinates: [number, number]
}

/**
 * Geographic polygon in GeoJSON format.
 * Represents a polygon geometry with linear rings.
 */
export interface GeoPolygon {
  /** Geometry type, should be 'Polygon' */
  type: 'Polygon'
  /** Array of linear rings (array of coordinate pairs) */
  coordinates: number[][][]
}

/**
 * Geographic line string in GeoJSON format.
 * Represents a line string geometry with multiple coordinate pairs.
 */
export interface GeoLineString {
  /** Geometry type, should be 'LineString' */
  type: 'LineString'
  /** Array of coordinate pairs [longitude, latitude] */
  coordinates: number[][]
}

/**
 * Geographic multi-point in GeoJSON format.
 * Represents multiple point geometries.
 */
export interface GeoMultiPoint {
  /** Geometry type, should be 'MultiPoint' */
  type: 'MultiPoint'
  /** Array of coordinate pairs [longitude, latitude] */
  coordinates: number[][]
}

/**
 * Geographic multi-line string in GeoJSON format.
 * Represents multiple line string geometries.
 */
export interface GeoMultiLineString {
  /** Geometry type, should be 'MultiLineString' */
  type: 'MultiLineString'
  /** Array of line strings (array of coordinate pairs) */
  coordinates: number[][][]
}

/**
 * Geographic multi-polygon in GeoJSON format.
 * Represents multiple polygon geometries.
 */
export interface GeoMultiPolygon {
  /** Geometry type, should be 'MultiPolygon' */
  type: 'MultiPolygon'
  /** Array of polygons (array of linear rings) */
  coordinates: number[][][][]
}

/**
 * Union type representing any valid GeoJSON geometry type supported by the backend.
 */
export type GeneralGeometry =
  | GeoPoint
  | GeoLineString
  | GeoPolygon
  | GeoMultiPoint
  | GeoMultiLineString
  | GeoMultiPolygon

/**
 * GeoJSON Feature with typed geometry.
 * Represents a single geographic feature with geometry and properties.
 */
export interface GeoFeature<T extends GeneralGeometry> {
  /** Feature type, should be 'Feature' */
  type: 'Feature'
  /** The geometry of this feature */
  geometry: T
  /** Feature properties as key-value pairs (null per GeoJSON spec) */
  properties: Record<string, any> | null
}

/**
 * GeoJSON FeatureCollection with typed geometries.
 * Represents a collection of geographic features.
 */
export interface GeoFeatureCollection<T extends GeneralGeometry> {
  /** FeatureCollection type, should be 'FeatureCollection' */
  type: 'FeatureCollection'
  /** Array of features in this collection */
  features: GeoFeature<T>[]
  /** Optional collection-level properties (null per GeoJSON spec) */
  properties?: Record<string, any> | null
}

/**
 * GeoJSON Feature with mixed geometry types.
 * Convenience type alias for features that can contain any supported geometry type.
 */
export type GeoFeatureWithGeneralGeometry = GeoFeature<GeneralGeometry>

/**
 * GeoJSON FeatureCollection with mixed geometry types.
 * Convenience type alias for feature collections that can contain any supported geometry type.
 */
export type GeoFeatureCollectionWithGeneralGeometry = GeoFeatureCollection<GeneralGeometry>

/**
 * Edit history record.
 * Tracks field edit history with key, date, and optional commit message.
 */
export interface EditRecord {
  /** Field that was edited */
  key: string
  /** ISO datetime string of edit */
  date: string
  /** Optional commit message */
  commit_msg?: string
}

/**
 * Robot configuration per field.
 * Configures robot behavior for a specific field.
 */
export interface RobotFieldConfig {
  /** Optional target acres per application */
  target_application_acres?: number
  /** Optional applications per cycle */
  applications_per_cycle?: number
}

/**
 * Structured field information from the database info column.
 * Contains comprehensive field metadata including season, dates, robot configs, and edit history.
 */
export interface FieldInfoData {
  /** Schema version */
  version: number
  /** Company name */
  company: string
  /** Field name */
  field_name: string
  /** Season code */
  season: string
  /** Year */
  year: string
  /** Field size in acres */
  size: number
  /** Planting date */
  planting_date: string
  /** Treatment start date */
  treatment_start_date: string
  /** Treatment end date */
  treatment_end_date: string
  /** Total passes planned */
  total_passes: number
  /** Whether field is active */
  active: boolean
  /** Optional farming practice */
  practice?: string
  /** Optional crop variety */
  variety?: string
  /** Treatments per cycle */
  treatments_per_cycle: number
  /** Robot configurations keyed by robot ID */
  robots: Record<string, RobotFieldConfig>
  /** Edit history array */
  edits: EditRecord[]
}

/**
 * Field-level metadata from the new nested structure.
 * Contains field ID, acreage, and bounding box from the new backend structure.
 */
export interface FieldMetadata {
  /** Field ID (integer in backend) */
  field_id: number
  /** Field size in acres */
  field_acres: number
  /** Bounding box polygon */
  bounding_box: GeoPolygon
}

/**
 * Treatment block boundary as a GeoJSON Feature.
 * Represents a single treatment block boundary polygon.
 */
export type BlockBoundary = GeoFeature<GeoPolygon>

/**
 * Row geometries within a treatment block as a FeatureCollection.
 * Represents row geometries that can contain mixed geometry types.
 */
export type RowGeometries = GeoFeatureCollection<GeneralGeometry>

/**
 * Treatment block with boundary and row geometries.
 * Represents a single treatment block with its boundary and row geometries.
 */
export interface TreatmentBlock {
  /** Block ID (integer in backend) */
  block_id: number
  /** Block boundary as a GeoJSON Feature */
  block_boundary: BlockBoundary
  /** Row geometries within this block as a FeatureCollection */
  row_geometries: RowGeometries
}

/**
 * Zones data containing treatment blocks and additional zone fields.
 * Contains the zones data with treatment blocks array and additional zone fields
 * (e.g., road, parking, hazard, fuel) which must be FeatureCollections according to backend validation.
 * Dynamic zone keys may be FeatureCollections or undefined; confirm with backend if other shapes are needed.
 */
export interface ZonesData {
  /** Array of treatment blocks */
  treatment_blocks: TreatmentBlock[]
  /** Additional zone fields as FeatureCollections (e.g., road, parking, hazard, fuel) */
  [key: string]: GeoFeatureCollectionWithGeneralGeometry | TreatmentBlock[] | undefined
}

/**
 * Field zones data with nested structure containing metadata and treatment blocks.
 * 
 * **Structure Overview:**
 * Field zones consist of two main components: `field_metadata` (field-level information)
 * and `zones` (treatment blocks and additional zone data).
 * 
 * **Field Metadata:**
 * The `field_metadata` property contains field-level information including:
 * - Field ID (integer identifier)
 * - Field acreage (size in acres)
 * - Bounding box (polygon defining the field boundary)
 * 
 * **Zones Data:**
 * The `zones` property contains:
 * - `treatment_blocks`: Array of structured treatment blocks with boundaries and row geometries
 * - Additional zone fields (road, parking, hazard, fuel) as FeatureCollections accessed via the index signature
 * 
 * **Treatment Blocks:**
 * Each treatment block in the `treatment_blocks` array includes:
 * - `block_id`: Unique identifier for the block (integer)
 * - `block_boundary`: Polygon feature defining the block boundary
 * - `row_geometries`: Feature collection containing row geometries with mixed geometry types
 * 
 * **Additional Zones:**
 * Extra zone fields beyond treatment blocks (e.g., road, parking, hazard, fuel) are stored
 * as FeatureCollections and accessed via the `ZonesData` index signature. This enables
 * extensibility for new zone types while maintaining type safety.
 * 
 * **Usage Example:**
 * ```typescript
 * // Accessing field zones data
 * const acres = fieldZones.field_metadata.field_acres
 * const boundingBox = fieldZones.field_metadata.bounding_box
 * const blocks = fieldZones.zones.treatment_blocks
 * const parkingZones = fieldZones.zones.parking // Additional zone as FeatureCollection
 * ```
 * 
 * **Backend Reference:**
 * This structure matches the backend Pydantic models in `app/models/information_hub.py`.
 * The backend no longer supports the old flat structure.
 */
export interface FieldZones {
  /** Field-level metadata including ID, acreage, and bounding box */
  field_metadata: FieldMetadata
  /** Zones data containing treatment blocks and additional zone FeatureCollections */
  zones: ZonesData
}

/**
 * Complete field data structure matching the database schema.
 * This is the main type returned from the fields API endpoint.
 */
export interface FieldData {
  /** Database primary key */
  id: number
  /** Field identifier (matches tile server naming) */
  field_id: string
  /** Field center point (nullable) */
  pin: GeoPoint | null
  /** Field zones data with metadata and treatment blocks (required) */
  zones: FieldZones
  /** Structured field information */
  field_info: FieldInfoData
}

/**
 * API response type for fields endpoint.
 * The API returns an unwrapped array of FieldData objects.
 */
export type FieldsApiResponse = FieldData[]


/**
 * Response type for the granular `/api/v1/field-info/ids` endpoint.
 * Returns a list of field IDs that can be used to fetch detailed field data.
 * 
 * @example
 * ```typescript
 * {
 *   "field_ids": ["field-1", "field-2", "field-3"]
 * }
 * ```
 */
export interface FieldIdsResponse {
  /** Array of field ID strings */
  field_ids: string[]
}

/**
 * Response type alias for the granular `/api/v1/field-info/field/{field_id}/zones` endpoint.
 * The zones endpoint returns the FieldZones object directly (not wrapped in a response object).
 * 
 * This type supports the granular API approach where field zones data is fetched
 * in a separate call rather than being included in a bulk endpoint response.
 * 
 * @see FieldZones for the full structure of zones data
 */
export type FieldZonesResponse = FieldZones

/**
 * Response type alias for the granular `/api/v1/field-info/field/{field_id}/info` endpoint.
 * The info endpoint returns the FieldInfoData object directly (not wrapped in a response object).
 * 
 * This type supports the granular API approach where field info data is fetched
 * in a separate call rather than being included in a bulk endpoint response.
 * 
 * @example
 * ```typescript
 * {
 *   "version": 1,
 *   "company": "Acme Corp",
 *   "field_name": "North Field",
 *   "season": "Spring",
 *   "year": "2024",
 *   // ... other field info properties
 * }
 * ```
 * 
 * @see FieldInfoData for the full structure of info data
 */
export type FieldInfoResponse = FieldInfoData

/**
 * Type Safety Notes:
 * 
 * - The `zones` structure uses union types because the backend accepts both dict and list formats
 * - The `pin` field is nullable (some fields may not have a center point defined)
 * - The `robots` field is a Record type allowing dynamic robot IDs as keys
 * - All date fields are strings (ISO format) not Date objects
 * - The `GeneralGeometry` union supports all GeoJSON geometry types from the backend (Point, LineString, Polygon, MultiPoint, MultiLineString, MultiPolygon)
 * - The `FieldZones` interface requires both `field_metadata` and `zones` properties, enforcing the new backend schema at compile time
 * - All field zones data must include field metadata (ID, acreage, bounding box) and zones data (treatment blocks array)
 * - The `ZonesData` index signature allows additional zone fields (e.g., road, parking, hazard, fuel) as FeatureCollections, enabling extensibility for new zone types
 * - The `TreatmentBlock` and related types (FieldMetadata, BlockBoundary, RowGeometries) match the backend Pydantic models exactly
 * - The granular API types (FieldIdsResponse, FieldZonesResponse, FieldInfoResponse) support fetching field data in separate calls rather than a single bulk endpoint
 */


