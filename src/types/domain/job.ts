import type { GeoFeature, GeoFeatureCollection, GeoPolygon, GeneralGeometry } from '@/types/api/fields'

/**
 * Robot model definition used for job scheduling.
 * 
 * Represents a specific robot configuration that can be used to execute jobs in the field.
 * The `rowSpacing` determines how many rows the robot can cover in a single pass, which
 * directly affects how rows are grouped into passes when creating jobs.
 */
export interface RobotModel {
  /** Unique identifier for the robot model (e.g., 'luna', 'eden') */
  id: string
  /** Display name for the robot model (e.g., 'Luna', 'Eden') */
  name: string
  /** Number of rows the robot can cover in a single pass (e.g., 6, 7) */
  rowSpacing: number
}

/**
 * Default robot models available for job scheduling.
 *
 * This shared configuration is used by UI widgets such as the RobotModelSelector.
 * If robot models become dynamic in the future (for example, loaded per-field or
 * from a backend source), consider moving this list into a dedicated configuration
 * module or exposing it via a store selector instead of keeping it static here.
 */
export const ROBOT_MODELS: RobotModel[] = [
  { id: 'luna', name: 'Luna', rowSpacing: 6 },
  { id: 'eden', name: 'Eden', rowSpacing: 7 },
]


/**
 * Properties for a single pass feature.
 * 
 * These properties contain the row references that make up this pass. Each entry
 * concatenates `block_id` and `row_id` from the treatment block row geometries in
 * the format `"block_id-row_id"` (e.g., `"1-1"`, `"1-2"`, `"2-1"`).
 */
export interface PassProperties {
  /**
   * Array of row identifiers included in this pass.
   * 
   * Each identifier uses the format `"block_id-row_id"` to reference a specific row
   * within a treatment block (e.g., `"1-1"`, `"1-2"`, `"2-1"`).
   */
  rows: string[]
  connections?: number[][][]
  /**
   * Optional array of Point features for unconnected polygon ends.
   * 
   * These red points are generated when auto-connection fails (distance threshold > 15m
   * between group centroids) or when groups are unpaired. Each point feature represents
   * a location requiring manual operator connection in future phases. Points have
   * properties like `{ type: 'start' | 'end', groupId?: string }` for UI rendering and
   * future manual connection workflows.
   * 
   * @see {@link generateConnectedPassGeometry} for generation logic
   */
  pendingPoints?: GeoJSON.Feature<GeoJSON.Point>[]
}

/**
 * Single pass feature representing a collection of rows treated together.
 * 
 * A pass is modeled as a GeoJSON Feature whose geometry can be:
 * - A Polygon (for single-block passes) that bounds all selected rows
 * - A MultiPolygon (for multi-block passes) containing one polygon per block's coverage area
 * - A MultiLineString (legacy format, may still exist in saved data) for cross-block paths
 * 
 * The `properties.rows` array contains the `block_id-row_id` references for all rows
 * that belong to this pass, allowing the UI to maintain a stable connection back to
 * the underlying row geometries. For multi-block passes with MultiPolygon geometry,
 * the `properties.connections` field contains LineString coordinates for inter-block
 * connection paths, which are rendered separately from the filled polygon areas.
 * 
 * The geometry type depends on whether rows span multiple blocks:
 * - Single-block selections use Polygon
 * - Multi-block selections use MultiPolygon (with connections in properties) to preserve
 *   filled coverage areas while preventing over-coverage of intermediate rows
 */
export type Pass = GeoFeature<GeneralGeometry> & {
  /** Pass properties including row references and optional connection paths */
  properties: PassProperties
}

/**
 * Aggregate job metadata and statistics.
 * 
 * This metadata is calculated when the job is saved and provides a quick summary
 * of the overall job, including how many passes and rows are included and the
 * total acreage covered.
 */
export interface JobMetadata {
  /** Field identifier matching the `Field.id` / `FieldData.field_id` format */
  field_id: string
  /** Total number of passes in this job */
  pass_count: number
  /** Total number of rows across all passes */
  row_count: number
  /** Total acreage covered by this job */
  acres: number
}

/**
 * Complete job definition representing a work order for treating a field.
 * 
 * Jobs are composed of multiple passes, where each pass covers one or more rows.
 * The `passes` FeatureCollection can be rendered directly on the map, while each
 * pass feature's `properties.rows` array maintains the relationship back to the
 * underlying treatment block row geometries. Jobs can span multiple treatment
 * blocks within a single field.
 * 
 * Example structure (simplified):
 * - `metadata.field_id`: ID of the field being treated
 * - `metadata.pass_count`: number of pass features in `passes.features`
 * - `metadata.row_count`: total number of referenced rows across all passes
 * - `metadata.acres`: acreage covered by all pass polygons
 */
export interface Job {
  /** Job-level metadata and aggregate statistics */
  metadata: JobMetadata
  /**
   * Collection of pass features for this job.
   * 
   * Each feature can be either a Polygon (for single-block passes) or a MultiLineString
   * (for cross-block connected passes) representing the area or path treated in a single pass.
   * All features include `PassProperties` with row references. This structure is compatible
   * with Mapbox GL FeatureCollection inputs.
   */
  passes: GeoFeatureCollection<GeneralGeometry> & {
    /** Array of pass features with typed properties */
    features: Pass[]
  }
}

/**
 * Type Safety Notes:
 * 
 * - Pass geometry can be either a `Polygon` (for single-block passes) or a `MultiLineString`
 *   (for cross-block connected passes) representing the bounding area or path of selected rows.
 * - Row references use the string format `"block_id-row_id"` for easy parsing and lookup.
 * - `JobMetadata` fields are derived/calculated when the job is saved, not directly user-input.
 * - Future extensions may include additional fields such as: `job_id`, `robot_model`, timestamps,
 *   status, and `operator_name`.
 * - For now, this structure intentionally keeps metadata minimal as requested, while keeping
 *   the passes FeatureCollection compatible with existing map rendering utilities.
 */


