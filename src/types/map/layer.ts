/**
 * Map Layer Types
 *
 * Comprehensive, type-safe definitions for configuring Mapbox GL layers and sources
 * within the centralized LayerManager system. These interfaces provide declarative
 * layer descriptions that abstract away imperative Mapbox GL API usage while still
 * exposing full paint/layout configuration and source management options.
 *
 * @see LayerConfig
 * @see SourceConfig
 * @see LayerGroup
 * @see LayerGroupOrder
 */

import type mapboxgl from 'mapbox-gl';
/**
 * Ordered layer groups used to determine automatic stacking when explicit anchors
 * are not provided.
 *
 * - `raster`: Raster tile layers (imagery, elevation). Rendered at the bottom of the map.
 * - `vector-base`: Base vector layers (treatment blocks). Rendered above raster imagery.
 * - `zones`: Zone layers (parking, hazard, fuel, road). Rendered above base vectors.
 * - `rows`: Row geometry layers (color-coded by block). Rendered above zones.
 * - `overlays`: Overlay layers (labels, measurements, drawings). Rendered at the top.
 *
 * The `LayerManager` uses these groups to compute insertion anchors when `beforeId`
 * is omitted, ensuring consistent visual hierarchy across the map.
 */
export type LayerGroup = 'raster' | 'vector-base' | 'zones' | 'rows' | 'overlays';

/**
 * Configuration for Mapbox GL data sources (GeoJSON, raster tiles, vector tiles).
 *
 * @property id Unique source identifier used by Mapbox GL.
 * @property type Source type (geojson, raster, or vector).
 * @property data/tiles/url/etc Inline data or tile templates exposed by the corresponding
 * Mapbox source specification.
 *
 * @example
 * ```ts
 * const geojsonSource: SourceConfig = ({
 *   id: 'treatment-blocks-source',
 *   type: 'geojson',
 *   data: treatmentBlocksFeatureCollection,
 * });
 * ```
 *
 * @example
 * ```ts
 * const rasterSource: SourceConfig = ({
 *   id: 'imagery',
 *   type: 'raster',
 *   tiles: ['https://example.com/tiles/{z}/{x}/{y}.png'],
 *   tileSize: 256,
 *   attribution: 'Imagery © Example Corp',
 * });
 * ```
 *
 * @example
 * ```ts
 * const vectorSource: SourceConfig = ({
 *   id: 'street-tiles',
 *   type: 'vector',
 *   tiles: ['https://example.com/vector-tiles/{z}/{x}/{y}.pbf'],
 *   minzoom: 6,
 *   maxzoom: 14,
 * });
 * ```
 *
 * @note GeoJSON sources support dynamic updates via `map.getSource(id).setData(...)`.
 *
 * @see LayerConfig
 * @see LayerManager.addSource
 */
export type GeoJSONSourceConfig = { id: string } & mapboxgl.GeoJSONSourceSpecification;
export type RasterSourceConfig = { id: string } & mapboxgl.RasterSourceSpecification;
export type VectorSourceConfig = { id: string } & mapboxgl.VectorSourceSpecification;

export type SourceConfig = GeoJSONSourceConfig | RasterSourceConfig | VectorSourceConfig;

/**
 * Declarative configuration for Mapbox GL layers consumed by `LayerManager.addLayer`.
 *
 * Provides exhaustive support for all Mapbox GL layer types used in the application,
 * enforcing type-safe paint/layout properties via discriminated unions keyed on the
 * layer `type`. Inline sources can be provided through `sourceConfig`, mirroring
 * Mapbox GL source specifications to preserve type safety.
 *
 * @property id Unique identifier for the layer. Must be unique across the map and is used for
 * visibility toggles, updates, and removal.
 * @property type Mapbox GL layer type. Determines the allowed paint and layout properties.
 * @property source Identifier of the source the layer reads from. When paired with `sourceConfig`,
 * the source will be registered automatically before the layer is added.
 * @property sourceConfig Optional inline source definition matching `SourceConfig`.
 * @property sourceLayer Name of the sub-layer within a vector tileset (for vector sources).
 * @property paint Layer paint properties. Typed according to the specified layer type.
 * @property layout Layer layout properties. Typed according to the specified layer type.
 * @property filter Optional Mapbox GL filter expression.
 * @property group Layer group used for automatic ordering when `beforeId` is not set. Defaults to `vector-base`.
 * @property beforeId Explicit layer anchor. Overrides group-based ordering if the target layer exists.
 * @property minzoom Minimum zoom level at which the layer is visible (range 0–24).
 * @property maxzoom Maximum zoom level at which the layer is visible (range 0–24).
 * @property visible Initial visibility state. Defaults to `true`.
 * @property metadata Arbitrary metadata for application logic. Not consumed by Mapbox GL.
 *
 * @example
 * ```ts
 * const rasterLayer: LayerConfig = {
 *   id: 'raster-tiles',
 *   type: 'raster',
 *   source: 'raster-source',
 *   sourceConfig: {
 *     id: 'raster-source',
 *     type: 'raster',
 *     tiles: ['https://example.com/tiles/{z}/{x}/{y}.png'],
 *   },
 *   group: 'raster',
 *   paint: {
 *     'raster-opacity': 0.7,
 *   },
 * };
 * ```
 *
 * @example
 * ```ts
 * const fillLayer: LayerConfig = {
 *   id: 'treatment-blocks-fill',
 *   type: 'fill',
 *   source: 'treatment-blocks-source',
 *   sourceConfig: {
 *     id: 'treatment-blocks-source',
 *     type: 'geojson',
 *     data: treatmentBlocksFeatureCollection,
 *   },
 *   group: 'vector-base',
 *   paint: {
 *     'fill-color': '#3b82f6',
 *     'fill-opacity': 0.2,
 *   },
 * };
 * ```
 *
 * @example
 * ```ts
 * const lineLayer: LayerConfig = {
 *   id: 'parking-outline',
 *   type: 'line',
 *   source: 'parking-source',
 *   sourceConfig: {
 *     id: 'parking-source',
 *     type: 'geojson',
 *     data: parkingFeatureCollection,
 *   },
 *   group: 'zones',
 *   beforeId: 'row-geometries-line',
 *   paint: {
 *     'line-color': '#F59E0B',
 *     'line-width': 2,
 *   },
 * };
 * ```
 *
 * @note Paint and layout properties are validated via Mapbox GL's discriminated unions, improving IDE autocomplete.
 * @note `LayerManager.toggleVisibility(layerId)` updates visibility independently of the `visible` property.
 *
 * @see SourceConfig
 * @see LayerGroup
 * @see LayerGroupOrder
 * @see LayerManager.addLayer
 */
interface BaseLayerConfig {
  id: string;
  group?: LayerGroup;
  beforeId?: string;
  minzoom?: number;
  maxzoom?: number;
  visible?: boolean;
  metadata?: Record<string, any>;
  filter?: mapboxgl.FilterSpecification;
}

interface SourceBoundLayerConfig extends BaseLayerConfig {
  source: string;
  sourceConfig?: SourceConfig;
}

interface VectorTileLayerConfig {
  sourceLayer?: string;
}

export interface FillLayerConfig extends SourceBoundLayerConfig, VectorTileLayerConfig {
  type: 'fill';
  paint?: mapboxgl.FillPaint;
  layout?: mapboxgl.FillLayout;
}

export interface LineLayerConfig extends SourceBoundLayerConfig, VectorTileLayerConfig {
  type: 'line';
  paint?: mapboxgl.LinePaint;
  layout?: mapboxgl.LineLayout;
}

export interface CircleLayerConfig extends SourceBoundLayerConfig, VectorTileLayerConfig {
  type: 'circle';
  paint?: mapboxgl.CirclePaint;
  layout?: mapboxgl.CircleLayout;
}

export interface SymbolLayerConfig extends SourceBoundLayerConfig, VectorTileLayerConfig {
  type: 'symbol';
  paint?: mapboxgl.SymbolPaint;
  layout?: mapboxgl.SymbolLayout;
}

export interface RasterLayerConfig extends SourceBoundLayerConfig {
  type: 'raster';
  paint?: mapboxgl.RasterPaint;
  layout?: mapboxgl.RasterLayout;
}

export interface HeatmapLayerConfig extends SourceBoundLayerConfig, VectorTileLayerConfig {
  type: 'heatmap';
  paint?: mapboxgl.HeatmapPaint;
  layout?: mapboxgl.HeatmapLayout;
}

export interface FillExtrusionLayerConfig extends SourceBoundLayerConfig, VectorTileLayerConfig {
  type: 'fill-extrusion';
  paint?: mapboxgl.FillExtrusionPaint;
  layout?: mapboxgl.FillExtrusionLayout;
}

export interface HillshadeLayerConfig extends SourceBoundLayerConfig {
  type: 'hillshade';
  paint?: mapboxgl.HillshadePaint;
  layout?: mapboxgl.HillshadeLayout;
}

export interface BackgroundLayerConfig extends BaseLayerConfig {
  type: 'background';
  paint?: mapboxgl.BackgroundPaint;
  layout?: mapboxgl.BackgroundLayout;
}

export type LayerConfig =
  | FillLayerConfig
  | LineLayerConfig
  | CircleLayerConfig
  | SymbolLayerConfig
  | RasterLayerConfig
  | HeatmapLayerConfig
  | FillExtrusionLayerConfig
  | HillshadeLayerConfig
  | BackgroundLayerConfig;

/**
 * Tracks ordered layer identifiers for each `LayerGroup`, enabling the LayerManager to
 * compute insertion anchors based on group precedence when explicit `beforeId` anchors
 * are not provided.
 *
 * @example
 * ```ts
 * const groupOrder: LayerGroupOrder = {
 *   raster: ['raster-tiles'],
 *   'vector-base': ['treatment-blocks-fill', 'treatment-blocks-outline'],
 *   zones: ['parking-fill', 'parking-outline', 'hazard-fill'],
 *   rows: ['row-geometries-line', 'row-geometries-fill'],
 *   overlays: [],
 * };
 * ```
 *
 * @note The `LayerManager` maintains this structure internally to compute `beforeId` anchors
 * when adding new layers without explicit positioning instructions.
 *
 * @see LayerGroup
 * @see LayerConfig
 */
export type LayerGroupOrder = Record<LayerGroup, string[]>;


