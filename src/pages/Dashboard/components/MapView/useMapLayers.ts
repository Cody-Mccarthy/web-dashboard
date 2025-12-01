import { useEffect, useMemo, useRef } from 'react';
import type {
  Map as MapboxMap,
  RasterLayer,
  RasterSourceSpecification,
  FillLayer,
  LineLayer,
  CircleLayer,
  GeoJSONSourceRaw,
} from 'mapbox-gl';
import { Popup } from 'mapbox-gl';
import type { Feature, FeatureCollection, Geometry, Polygon, MultiLineString, MultiPolygon, LineString, Point } from 'geojson';
import { type MapViewProps } from './MapView.types';
import { useDashboardStore, selectTreatmentBlocks } from '@/stores/pages/dashboard';
import { useJobStore, selectRobotModel, selectActiveSelection, selectPasses, selectGroupedGeometries, selectPendingPoints } from '@/stores/pages/dashboard/job-store';
import { selectCurrentView } from '@/stores/pages/dashboard/dashboard-store';
import { getBlockColor, JOB_GROUPED_COLOR, JOB_ACTIVE_SELECTION_COLOR, JOB_PASS_COLOR, RED_PENDING_COLOR } from '@/pages/Dashboard/utils/colors';
import { useMapRowSelection } from '@/hooks/useMapRowSelection';

const RASTER_SOURCE_ID = 'raster-source';
const RASTER_LAYER_ID = 'raster-tiles';
const BLOCK_SOURCE_ID = 'blocks-source';
const BLOCK_LAYER_ID = 'block-boundaries';
const ROW_SOURCE_ID = 'rows-source';
const ROW_LAYER_ID = 'row-lines';
const GROUPED_ROWS_SOURCE_ID = 'grouped-rows-source'; 
const GROUPED_ROWS_LAYER_ID = 'grouped-rows-fill';
const GROUPED_ROWS_OUTLINE_LAYER_ID = 'grouped-rows-outline';
const ACTIVE_SELECTION_SOURCE_ID = 'active-selection-source';
const ACTIVE_SELECTION_FILL_LAYER_ID = 'active-selection-fill';
const ACTIVE_SELECTION_OUTLINE_LAYER_ID = 'active-selection-outline';
const PASSES_SOURCE_ID = 'passes-source';
const PASSES_FILL_LAYER_ID = 'passes-fill';
const PASSES_OUTLINE_LAYER_ID = 'passes-outline';
const PASSES_LINE_SOURCE_ID = 'passes-line-source';
const PASSES_LINE_LAYER_ID = 'passes-line';
const PASSES_MULTIPOLYGON_SOURCE_ID = 'passes-multipolygon-source';
const PASSES_MULTIPOLYGON_FILL_LAYER_ID = 'passes-multipolygon-fill';
const PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID = 'passes-multipolygon-outline';
const PASSES_CONNECTIONS_SOURCE_ID = 'passes-connections-source';
const PASSES_CONNECTIONS_LINE_LAYER_ID = 'passes-connections-line';
const PENDING_POINTS_SOURCE_ID = 'pending-points-source';
const PENDING_POINTS_LAYER_ID = 'pending-points';

/**
 * Safely extracts and parses the rows property from a GeoJSON feature.
 * Handles both stringified JSON arrays (from Mapbox serialization) and native arrays.
 * 
 * @param feature - GeoJSON feature with properties
 * @returns Array of row IDs, or empty array if parsing fails
 */
function parseRowsProperty(feature: Feature<Polygon>): string[] {
  const rawRows = (feature.properties as any)?.rows as unknown
  
  if (typeof rawRows === 'string') {
    try {
      const parsed = JSON.parse(rawRows)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  
  return Array.isArray(rawRows) ? rawRows : []
}

function useMapLayers({
  mapRef,
  rasterUrl,
  rasterMinZoom,
  rasterMaxZoom,
  bounds,
}: {
  mapRef: React.RefObject<MapboxMap>;
} & Pick<MapViewProps, 'rasterUrl' | 'rasterMinZoom' | 'rasterMaxZoom' | 'bounds'>): void {
  const treatmentBlocks = useDashboardStore(selectTreatmentBlocks);
  const currentView = useDashboardStore(selectCurrentView);
  const selectedRobotModel = useJobStore(selectRobotModel);
  const activeSelection = useJobStore(selectActiveSelection);
  const passes = useJobStore(selectPasses);
  const groupedGeometries = useJobStore(selectGroupedGeometries);
  const pendingPoints = useJobStore(selectPendingPoints);

  const blockCollection = useMemo<FeatureCollection<Polygon> | null>(() => {
    if (!treatmentBlocks || treatmentBlocks.length === 0) {
      return null;
    }

    const features: Feature<Polygon>[] = treatmentBlocks
      .map((block) => {
        const boundary = block.block_boundary;
        if (!boundary?.geometry) {
          return null;
        }

        const color = getBlockColor(block.block_id);

        return {
          type: 'Feature',
          geometry: boundary.geometry as unknown as Polygon,
          properties: {
            ...(boundary.properties ?? {}),
            blockId: block.block_id,
            color,
          },
        };
      })
      .filter(Boolean) as Feature<Polygon>[];

    if (features.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }, [treatmentBlocks]);

  const rowCollection = useMemo<FeatureCollection<Geometry> | null>(() => {
    if (!treatmentBlocks || treatmentBlocks.length === 0) {
      return null;
    }

    const features: Feature<Geometry>[] = [];

    treatmentBlocks.forEach((block) => {
      const collection = block.row_geometries?.features ?? [];
      collection.forEach((feature, index) => {
        if (!feature.geometry) {
          return;
        }

        features.push({
          type: 'Feature',
          geometry: feature.geometry as unknown as Geometry,
          properties: {
            ...(feature.properties ?? {}),
            blockId: block.block_id,
            rowIndex: index,
          },
        });
      });
    });

    if (features.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }, [treatmentBlocks]);

  const groupedRowsCollection = useMemo<FeatureCollection<Polygon> | null>(() => {
    if (currentView !== 'jobCreation') {
      return null;
    }

    return groupedGeometries;
  }, [currentView, groupedGeometries]);

  const activeSelectionCollection = useMemo<FeatureCollection<Polygon> | null>(() => {
    if (!groupedRowsCollection || !activeSelection || activeSelection.length === 0) {
      return null;
    }

    const selectionSet = new Set(activeSelection);

    const features = groupedRowsCollection.features.filter((feature) => {
      const rows = parseRowsProperty(feature);
      if (rows.length === 0) {
        return false;
      }

      return rows.some((rowId) => selectionSet.has(rowId));
    });

    if (features.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }, [groupedRowsCollection, activeSelection]);

  const polygonPassesCollection = useMemo<FeatureCollection<Polygon> | null>(() => {
    if (!passes || passes.length === 0) {
      return null;
    }

    const polygonFeatures = passes.filter(
      (pass) => pass.geometry.type === 'Polygon'
    ) as Feature<Polygon>[];

    if (polygonFeatures.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features: polygonFeatures,
    };
  }, [passes]);

  const multiPolygonPassesCollection = useMemo<FeatureCollection<MultiPolygon> | null>(() => {
    if (!passes || passes.length === 0) {
      return null;
    }

    const multiPolygonFeatures = passes.filter(
      (pass) => pass.geometry.type === 'MultiPolygon'
    ) as Feature<MultiPolygon>[];

    if (multiPolygonFeatures.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features: multiPolygonFeatures,
    };
  }, [passes]);

  const passConnectionsCollection = useMemo<FeatureCollection<LineString> | null>(() => {
    if (!passes || passes.length === 0) {
      return null;
    }

    const connectionFeatures: Feature<LineString>[] = [];

    for (const pass of passes) {
      const connections = pass.properties?.connections;
      if (connections && Array.isArray(connections)) {
        for (const connectionCoords of connections) {
          if (Array.isArray(connectionCoords) && connectionCoords.length >= 2) {
            connectionFeatures.push({
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: connectionCoords,
              },
              properties: {},
            });
          }
        }
      }
    }

    if (connectionFeatures.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features: connectionFeatures,
    };
  }, [passes]);

  const lineStringPassesCollection = useMemo<FeatureCollection<MultiLineString> | null>(() => {
    if (!passes || passes.length === 0) {
      return null;
    }

    const lineStringFeatures = passes.filter(
      (pass) => pass.geometry.type === 'MultiLineString'
    ) as Feature<MultiLineString>[];

    if (lineStringFeatures.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features: lineStringFeatures,
    };
  }, [passes]);

  const pendingPointsCollection = useMemo<FeatureCollection<Point> | null>(() => {
    if (!pendingPoints || pendingPoints.length === 0) {
      return null;
    }

    return {
      type: 'FeatureCollection',
      features: pendingPoints,
    };
  }, [pendingPoints]);

  // Ref to track previous pending points content to avoid unnecessary updates
  const prevPendingPointsKeyRef = useRef<string>('');
  const pendingPointsRef = useRef(pendingPoints);
  // Ref to track previous grouped geometries content to avoid unnecessary re-syncs
  const prevGroupedGeometriesKeyRef = useRef<string>('');

  useEffect(() => {
    // Re-register the style.load listener whenever layer inputs change.
    // Cleanup always removes the previous listener, guaranteeing a single active handler.
    const map = mapRef.current;
    if (!map) {
      return;
    }

    // Track popup instance and handler references for pending points hover behavior
    let pendingPointsPopup: Popup | null = null;
    let pendingPointsMouseEnterHandler: ((e: mapboxgl.MapLayerMouseEvent) => void) | null = null;
    let pendingPointsMouseLeaveHandler: (() => void) | null = null;

    const removeRasterLayer = () => {
      if (map.getLayer(RASTER_LAYER_ID)) {
        map.removeLayer(RASTER_LAYER_ID);
      }
      if (map.getSource(RASTER_SOURCE_ID)) {
        map.removeSource(RASTER_SOURCE_ID);
      }
    };

    const removeVectorLayers = () => {
      const hadBlockLayer = Boolean(map.getLayer(BLOCK_LAYER_ID));
      const hadRowLayer = Boolean(map.getLayer(ROW_LAYER_ID));
      const hadGroupedRowsLayer = Boolean(map.getLayer(GROUPED_ROWS_LAYER_ID));
      const hadGroupedRowsOutlineLayer = Boolean(map.getLayer(GROUPED_ROWS_OUTLINE_LAYER_ID));
      const hadActiveSelectionLayer = Boolean(map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID));
      const hadPassesLayer = Boolean(map.getLayer(PASSES_FILL_LAYER_ID));

      // Clean up pending points hover handlers before removing layer
      if (pendingPointsMouseEnterHandler && pendingPointsMouseLeaveHandler) {
        map.off('mouseenter', PENDING_POINTS_LAYER_ID, pendingPointsMouseEnterHandler);
        map.off('mouseleave', PENDING_POINTS_LAYER_ID, pendingPointsMouseLeaveHandler);
        pendingPointsMouseEnterHandler = null;
        pendingPointsMouseLeaveHandler = null;
      }
      if (pendingPointsPopup) {
        pendingPointsPopup.remove();
        pendingPointsPopup = null;
      }

      if (map.getLayer(ROW_LAYER_ID)) {
        map.removeLayer(ROW_LAYER_ID);
      }
      if (map.getLayer(BLOCK_LAYER_ID)) {
        map.removeLayer(BLOCK_LAYER_ID);
      }
      if (map.getLayer(PENDING_POINTS_LAYER_ID)) {
        map.removeLayer(PENDING_POINTS_LAYER_ID);
      }
      if (map.getLayer(PASSES_CONNECTIONS_LINE_LAYER_ID)) {
        map.removeLayer(PASSES_CONNECTIONS_LINE_LAYER_ID);
      }
      if (map.getLayer(PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID)) {
        map.removeLayer(PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID);
      }
      if (map.getLayer(PASSES_MULTIPOLYGON_FILL_LAYER_ID)) {
        map.removeLayer(PASSES_MULTIPOLYGON_FILL_LAYER_ID);
      }
      if (map.getLayer(PASSES_LINE_LAYER_ID)) {
        map.removeLayer(PASSES_LINE_LAYER_ID);
      }
      if (map.getLayer(PASSES_OUTLINE_LAYER_ID)) {
        map.removeLayer(PASSES_OUTLINE_LAYER_ID);
      }
      if (map.getLayer(PASSES_FILL_LAYER_ID)) {
        map.removeLayer(PASSES_FILL_LAYER_ID);
      }
      if (map.getLayer(ACTIVE_SELECTION_OUTLINE_LAYER_ID)) {
        map.removeLayer(ACTIVE_SELECTION_OUTLINE_LAYER_ID);
      }
      if (map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID)) {
        map.removeLayer(ACTIVE_SELECTION_FILL_LAYER_ID);
      }
      if (map.getLayer(GROUPED_ROWS_OUTLINE_LAYER_ID)) {
        map.removeLayer(GROUPED_ROWS_OUTLINE_LAYER_ID);
      }
      if (map.getLayer(GROUPED_ROWS_LAYER_ID)) {
        map.removeLayer(GROUPED_ROWS_LAYER_ID);
      }
      if (map.getSource(ROW_SOURCE_ID)) {
        map.removeSource(ROW_SOURCE_ID);
      }
      if (map.getSource(BLOCK_SOURCE_ID)) {
        map.removeSource(BLOCK_SOURCE_ID);
      }
      if (map.getSource(PENDING_POINTS_SOURCE_ID)) {
        map.removeSource(PENDING_POINTS_SOURCE_ID);
      }
      if (map.getSource(PASSES_CONNECTIONS_SOURCE_ID)) {
        map.removeSource(PASSES_CONNECTIONS_SOURCE_ID);
      }
      if (map.getSource(PASSES_MULTIPOLYGON_SOURCE_ID)) {
        map.removeSource(PASSES_MULTIPOLYGON_SOURCE_ID);
      }
      if (map.getSource(PASSES_LINE_SOURCE_ID)) {
        map.removeSource(PASSES_LINE_SOURCE_ID);
      }
      if (map.getSource(PASSES_SOURCE_ID)) {
        map.removeSource(PASSES_SOURCE_ID);
      }
      if (map.getSource(ACTIVE_SELECTION_SOURCE_ID)) {
        map.removeSource(ACTIVE_SELECTION_SOURCE_ID);
      }
      if (map.getSource(GROUPED_ROWS_SOURCE_ID)) {
        map.removeSource(GROUPED_ROWS_SOURCE_ID);
      }

      // Removed verbose logging for normal layer cleanup
    };

    const addRasterLayer = () => {
      if (!rasterUrl) {
        return;
      }

      const sourceConfig: RasterSourceSpecification = {
        type: 'raster',
        tiles: [rasterUrl],
        tileSize: 256,
        scheme: 'tms',
      };

      if (Array.isArray(bounds) && bounds.length === 4) {
        sourceConfig.bounds = bounds;
      }

      map.addSource(RASTER_SOURCE_ID, sourceConfig);

      const layerConfig: RasterLayer = {
        id: RASTER_LAYER_ID,
        type: 'raster',
        source: RASTER_SOURCE_ID,
        paint: {
          'raster-opacity': 0.7,
        },
      };

      if (typeof rasterMinZoom === 'number') {
        layerConfig.minzoom = rasterMinZoom;
      }
      if (typeof rasterMaxZoom === 'number') {
        layerConfig.maxzoom = rasterMaxZoom;
      }

      map.addLayer(layerConfig);
    };

    const addVectorLayers = () => {
      const shouldShowFieldLayers = currentView === 'field';
      
      const hasBlockData = Boolean(blockCollection);
      const hasRowData = Boolean(rowCollection) && shouldShowFieldLayers;

      // In field view we show both block polygons and row lines.
      // In jobCreation view we show block polygons as the base treatment overlay,
      // but we keep row lines hidden (controlled by shouldShowFieldLayers).
      if (!hasBlockData && !hasRowData) {
        return;
      }

      if (blockCollection) {
        const blockSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: blockCollection,
        };

        map.addSource(BLOCK_SOURCE_ID, blockSource);

        const blockLayer: FillLayer = {
          id: BLOCK_LAYER_ID,
          type: 'fill',
          source: BLOCK_SOURCE_ID,
          paint: {
            'fill-color': ['coalesce', ['get', 'color'], '#3b82f6'],
            'fill-opacity': 0.32,
            'fill-outline-color': '#1f2937',
          },
        };

        map.addLayer(blockLayer);
        if (import.meta.env.DEV) {
          console.info('[useMapLayers] Added block layer above raster');
        }
      }

      if (rowCollection && shouldShowFieldLayers) {
        const rowSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: rowCollection,
        };

        map.addSource(ROW_SOURCE_ID, rowSource);

        const rowLayer: LineLayer = {
          id: ROW_LAYER_ID,
          type: 'line',
          source: ROW_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#111827',
            'line-width': 1.6,
            'line-opacity': 0.5,
          },
        };

        map.addLayer(rowLayer);
        if (import.meta.env.DEV) {
          console.info('[useMapLayers] Added row layer above blocks');
        }
      }
    };

    // JobCreationView layering:
    // - Currently this hook keeps the initial view raster-only until a robot model is selected;
    //   zones are not yet rendered here.
    // - When a zones layer is introduced, it should be wired so JobCreationView starts as
    //   raster → zones, then (after robot model selection) grouped rows, active selection,
    //   and passes are added above zones while row lines remain hidden.
    const addJobLayers = () => {
      if (currentView !== 'jobCreation') {
        return;
      }

      if (!groupedRowsCollection && !activeSelectionCollection && !polygonPassesCollection && !multiPolygonPassesCollection) {
        return;
      }

      if (groupedRowsCollection) {
        const featureCount = groupedRowsCollection.features.length
        const threshold = 3000
        
        if (import.meta.env.DEV) {
          if (featureCount > threshold) {
            console.warn('[useMapLayers] High group count detected', {
              featureCount,
              threshold,
              note: 'Consider refining selection or applying caps for better performance',
            });
          } else {
            console.info('[useMapLayers] Rendering grouped geometries from job store', {
              featureCount,
            });
          }
        }

        const groupedSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: groupedRowsCollection,
        };

        map.addSource(GROUPED_ROWS_SOURCE_ID, groupedSource);

        const groupedLayer: FillLayer = {
          id: GROUPED_ROWS_LAYER_ID,
          type: 'fill',
          source: GROUPED_ROWS_SOURCE_ID,
          paint: {
            'fill-color': JOB_GROUPED_COLOR,
            'fill-opacity': 0.5,
          },
        };

        const groupedOutlineLayer: LineLayer = {
          id: GROUPED_ROWS_OUTLINE_LAYER_ID,
          type: 'line',
          source: GROUPED_ROWS_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': JOB_GROUPED_COLOR,
            'line-width': 1.5,
            'line-opacity': 0.9,
          },
        };

        // Grouped rows are the first job layer. Add to top of stack to render above raster, blocks, and rows.
        map.addLayer(groupedLayer, undefined);
        if (!map.getLayer(GROUPED_ROWS_LAYER_ID)) {
          console.warn('[useMapLayers] Anchor layer missing: GROUPED_ROWS_LAYER_ID, adding to top');
        }
        map.addLayer(groupedOutlineLayer, map.getLayer(GROUPED_ROWS_LAYER_ID) ? GROUPED_ROWS_LAYER_ID : undefined);
      }

      if (activeSelectionCollection) {
        const activeSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: activeSelectionCollection,
        };

        map.addSource(ACTIVE_SELECTION_SOURCE_ID, activeSource);

        const activeFillLayer: FillLayer = {
          id: ACTIVE_SELECTION_FILL_LAYER_ID,
          type: 'fill',
          source: ACTIVE_SELECTION_SOURCE_ID,
          paint: {
            'fill-color': JOB_ACTIVE_SELECTION_COLOR,
            'fill-opacity': 0.5,
          },
        };

        const activeOutlineLayer: LineLayer = {
          id: ACTIVE_SELECTION_OUTLINE_LAYER_ID,
          type: 'line',
          source: ACTIVE_SELECTION_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': JOB_ACTIVE_SELECTION_COLOR,
            'line-width': 2,
            'line-opacity': 0.9,
          },
        };

        // Active selection sits directly above grouped rows when they exist; otherwise add to top.
        const anchorForActiveFill = map.getLayer(GROUPED_ROWS_LAYER_ID) ? GROUPED_ROWS_LAYER_ID : undefined;

        map.addLayer(activeFillLayer, anchorForActiveFill);
        if (import.meta.env.DEV && !anchorForActiveFill) {
          console.info('[useMapLayers] No grouped rows layer, adding active selection to top');
        }
        if (!map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID)) {
          console.warn('[useMapLayers] Anchor layer missing: ACTIVE_SELECTION_FILL_LAYER_ID, adding to top');
        }
        map.addLayer(activeOutlineLayer, map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID) ? ACTIVE_SELECTION_FILL_LAYER_ID : undefined);
      }

      if (polygonPassesCollection) {
        const passesSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: polygonPassesCollection,
        };

        map.addSource(PASSES_SOURCE_ID, passesSource);

        const passesFillLayer: FillLayer = {
          id: PASSES_FILL_LAYER_ID,
          type: 'fill',
          source: PASSES_SOURCE_ID,
          paint: {
            'fill-color': JOB_PASS_COLOR,
            'fill-opacity': 0.4,
          },
        };

        const passesOutlineLayer: LineLayer = {
          id: PASSES_OUTLINE_LAYER_ID,
          type: 'line',
          source: PASSES_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': JOB_PASS_COLOR,
            'line-width': 2,
            'line-opacity': 0.9,
          },
        };

        // Passes sit directly above the active selection fill when it exists, otherwise
        // above grouped rows, otherwise add to top.
        const anchorForPassesFill = map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID) ? ACTIVE_SELECTION_FILL_LAYER_ID : (map.getLayer(GROUPED_ROWS_LAYER_ID) ? GROUPED_ROWS_LAYER_ID : undefined);

        map.addLayer(passesFillLayer, anchorForPassesFill);
        if (import.meta.env.DEV && !anchorForPassesFill) {
          console.info('[useMapLayers] No selection/grouped layers, adding passes to top');
        }
        if (!map.getLayer(PASSES_FILL_LAYER_ID)) {
          console.warn('[useMapLayers] Anchor layer missing: PASSES_FILL_LAYER_ID, adding to top');
        }
        map.addLayer(passesOutlineLayer, map.getLayer(PASSES_FILL_LAYER_ID) ? PASSES_FILL_LAYER_ID : undefined);
      }

      if (multiPolygonPassesCollection) {
        if (import.meta.env.DEV) {
          console.info('[useMapLayers] Rendering MultiPolygon passes', {
            featureCount: multiPolygonPassesCollection.features.length,
          });
        }

        const multiPolygonSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: multiPolygonPassesCollection,
        };

        map.addSource(PASSES_MULTIPOLYGON_SOURCE_ID, multiPolygonSource);

        const multiPolygonFillLayer: FillLayer = {
          id: PASSES_MULTIPOLYGON_FILL_LAYER_ID,
          type: 'fill',
          source: PASSES_MULTIPOLYGON_SOURCE_ID,
          paint: {
            'fill-color': JOB_PASS_COLOR,
            'fill-opacity': 0.4,
          },
        };

        const multiPolygonOutlineLayer: LineLayer = {
          id: PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID,
          type: 'line',
          source: PASSES_MULTIPOLYGON_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': JOB_PASS_COLOR,
            'line-width': 2,
            'line-opacity': 0.9,
          },
        };

        // MultiPolygon passes sit directly above polygon passes when they exist, otherwise above active selection
        const anchorForMultiPolygonFill = map.getLayer(PASSES_FILL_LAYER_ID) 
          ? PASSES_FILL_LAYER_ID 
          : (map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID) 
            ? ACTIVE_SELECTION_FILL_LAYER_ID 
            : (map.getLayer(GROUPED_ROWS_LAYER_ID) 
              ? GROUPED_ROWS_LAYER_ID 
              : undefined));

        map.addLayer(multiPolygonFillLayer, anchorForMultiPolygonFill);
        if (import.meta.env.DEV && !anchorForMultiPolygonFill) {
          console.info('[useMapLayers] No passes/selection layers, adding multipolygon to top');
        }
        if (!map.getLayer(PASSES_MULTIPOLYGON_FILL_LAYER_ID)) {
          console.warn('[useMapLayers] Anchor layer missing: PASSES_MULTIPOLYGON_FILL_LAYER_ID, adding to top');
        }
        map.addLayer(multiPolygonOutlineLayer, map.getLayer(PASSES_MULTIPOLYGON_FILL_LAYER_ID) ? PASSES_MULTIPOLYGON_FILL_LAYER_ID : undefined);
      }

      if (passConnectionsCollection) {
        if (import.meta.env.DEV) {
          console.info('[useMapLayers] Rendering pass connections', {
            featureCount: passConnectionsCollection.features.length,
          });
        }

        const connectionsSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: passConnectionsCollection,
        };

        map.addSource(PASSES_CONNECTIONS_SOURCE_ID, connectionsSource);

        const connectionsLineLayer: LineLayer = {
          id: PASSES_CONNECTIONS_LINE_LAYER_ID,
          type: 'line',
          source: PASSES_CONNECTIONS_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': JOB_PASS_COLOR,
            'line-width': 4,
            'line-opacity': 1.0,
          },
        };

        // Connections sit above MultiPolygon outline when it exists, otherwise above polygon outline
        const anchorForConnections = map.getLayer(PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID)
          ? PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID
          : (map.getLayer(PASSES_OUTLINE_LAYER_ID)
            ? PASSES_OUTLINE_LAYER_ID
            : (map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID)
              ? ACTIVE_SELECTION_FILL_LAYER_ID
              : (map.getLayer(GROUPED_ROWS_LAYER_ID)
                ? GROUPED_ROWS_LAYER_ID
                : undefined)));

        map.addLayer(connectionsLineLayer, anchorForConnections);
        if (import.meta.env.DEV && !anchorForConnections) {
          console.info('[useMapLayers] No pass outline layers, adding connections to top');
        }
      }

      // Legacy MultiLineString passes: render with subtle styling for backward compatibility.
      // These represent old saved jobs that used wireframe paths. New passes should use
      // MultiPolygon (for multi-block) or Polygon (for single-block) for filled polygon rendering.
      // Legacy passes are rendered with thin lines and lower opacity to differentiate them
      // from the new filled polygon passes while keeping old jobs visible.
      if (lineStringPassesCollection) {
        const legacyLineSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: lineStringPassesCollection,
        };

        map.addSource(PASSES_LINE_SOURCE_ID, legacyLineSource);

        const legacyLineLayer: LineLayer = {
          id: PASSES_LINE_LAYER_ID,
          type: 'line',
          source: PASSES_LINE_SOURCE_ID,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': JOB_PASS_COLOR,
            'line-width': 1.5,
            'line-opacity': 0.4,
          },
        };

        // Legacy passes sit above connections when they exist, otherwise above MultiPolygon outline
        const anchorForLegacyLine = map.getLayer(PASSES_CONNECTIONS_LINE_LAYER_ID)
          ? PASSES_CONNECTIONS_LINE_LAYER_ID
          : (map.getLayer(PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID)
            ? PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID
            : (map.getLayer(PASSES_OUTLINE_LAYER_ID)
              ? PASSES_OUTLINE_LAYER_ID
              : (map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID)
                ? ACTIVE_SELECTION_FILL_LAYER_ID
                : (map.getLayer(GROUPED_ROWS_LAYER_ID)
                  ? GROUPED_ROWS_LAYER_ID
                  : undefined))));

        map.addLayer(legacyLineLayer, anchorForLegacyLine);
        if (import.meta.env.DEV && !anchorForLegacyLine) {
          console.info('[useMapLayers] No connection/pass layers, adding legacy lines to top');
        }
      }

      if (pendingPointsCollection) {
        if (import.meta.env.DEV) {
          console.info('[useMapLayers] Rendering pending connection points', {
            featureCount: pendingPointsCollection.features.length,
          });
        }

        const pendingSource: GeoJSONSourceRaw = {
          type: 'geojson',
          data: pendingPointsCollection,
        };

        map.addSource(PENDING_POINTS_SOURCE_ID, pendingSource);

        const pendingLayer: CircleLayer = {
          id: PENDING_POINTS_LAYER_ID,
          type: 'circle',
          source: PENDING_POINTS_SOURCE_ID,
          paint: {
            'circle-color': RED_PENDING_COLOR,
            'circle-radius': 6,
            'circle-opacity': 0.9,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#FFFFFF',
          },
        };

        // Pending points sit above legacy line layer when it exists, otherwise above connections
        const anchorForPendingPoints = map.getLayer(PASSES_LINE_LAYER_ID)
          ? PASSES_LINE_LAYER_ID
          : (map.getLayer(PASSES_CONNECTIONS_LINE_LAYER_ID)
            ? PASSES_CONNECTIONS_LINE_LAYER_ID
            : (map.getLayer(PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID)
              ? PASSES_MULTIPOLYGON_OUTLINE_LAYER_ID
              : (map.getLayer(PASSES_OUTLINE_LAYER_ID)
                ? PASSES_OUTLINE_LAYER_ID
                : (map.getLayer(ACTIVE_SELECTION_FILL_LAYER_ID)
                  ? ACTIVE_SELECTION_FILL_LAYER_ID
                  : (map.getLayer(GROUPED_ROWS_LAYER_ID)
                    ? GROUPED_ROWS_LAYER_ID
                    : undefined)))));

        map.addLayer(pendingLayer, anchorForPendingPoints);
        if (import.meta.env.DEV && !anchorForPendingPoints) {
          console.info('[useMapLayers] No line/pass layers, adding pending points to top');
        }

        // Register hover handlers for pending points layer
        // These handlers are registered only once per style load within syncLayers wiring
        pendingPointsMouseEnterHandler = (e) => {
          map.getCanvas().style.cursor = 'pointer';
          const coordinates = (e.features?.[0]?.geometry as Point)?.coordinates;
          if (coordinates && Array.isArray(coordinates) && coordinates.length >= 2) {
            if (pendingPointsPopup) {
              pendingPointsPopup.remove();
            }
            pendingPointsPopup = new Popup()
              .setLngLat([coordinates[0], coordinates[1]])
              .setHTML('Manual connection needed')
              .addTo(map);
          }
        };

        pendingPointsMouseLeaveHandler = () => {
          map.getCanvas().style.cursor = '';
          if (pendingPointsPopup) {
            pendingPointsPopup.remove();
            pendingPointsPopup = null;
          }
        };

        map.on('mouseenter', PENDING_POINTS_LAYER_ID, pendingPointsMouseEnterHandler);
        map.on('mouseleave', PENDING_POINTS_LAYER_ID, pendingPointsMouseLeaveHandler);
      }
    };

    const syncLayers = () => {
      // Check if grouped geometries content actually changed before re-syncing
      const groupedGeometriesKey = groupedRowsCollection
        ? `${groupedRowsCollection.features.length}-${groupedRowsCollection.features
            .map((f) => {
              const rows = parseRowsProperty(f);
              return rows.join('-');
            })
            .join('|')}`
        : '';

      if (groupedGeometriesKey !== prevGroupedGeometriesKeyRef.current) {
        prevGroupedGeometriesKeyRef.current = groupedGeometriesKey;
      } else if (groupedGeometriesKey !== '') {
        // Grouped geometries haven't changed, skip full re-sync if only they would trigger it
        // This is a defensive check - the main dependency array should prevent unnecessary runs
      }

      removeRasterLayer();
      removeVectorLayers();

      if (rasterUrl) {
        addRasterLayer();
      }

      // Add vector layers after raster to ensure they overlay the satellite imagery
      addVectorLayers();
      addJobLayers();
    };

    if (map.isStyleLoaded()) {
      syncLayers();
    }

    map.on('style.load', syncLayers);

    return () => {
      map.off('style.load', syncLayers);
      removeVectorLayers();
      removeRasterLayer();
    };
  }, [
    mapRef,
    rasterUrl,
    rasterMinZoom,
    rasterMaxZoom,
    bounds ? bounds.join(',') : '',
    blockCollection,
    rowCollection,
    currentView,
    groupedRowsCollection,
    activeSelection ? activeSelection.join(',') : '',
    polygonPassesCollection?.features.length ?? 0,
    multiPolygonPassesCollection?.features.length ?? 0,
    passConnectionsCollection?.features.length ?? 0,
    lineStringPassesCollection?.features.length ?? 0,
  ]);

  // Separate effect to update pending points source data when it changes
  // This ensures the source reflects the latest feature set even when points change but remain non-empty
  // Only depend on length to avoid infinite loops, but check actual content inside using refs
  useEffect(() => {
    // Update ref with latest pendingPoints
    pendingPointsRef.current = pendingPoints;

    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) {
      return;
    }

    const source = map.getSource(PENDING_POINTS_SOURCE_ID);
    if (!source || source.type !== 'geojson') {
      return;
    }

    const currentPoints = pendingPointsRef.current;
    if (!currentPoints || currentPoints.length === 0) {
      if (prevPendingPointsKeyRef.current !== '') {
        prevPendingPointsKeyRef.current = '';
      }
      // Early return if pendingPointsCollection is null to avoid source.setData calls
      if (!pendingPointsCollection) {
        return;
      }
      return;
    }

    if (!pendingPointsCollection) {
      return;
    }

    // Create a stable key from the current pendingPoints to detect actual content changes
    // Use length and a simple hash of coordinates to avoid JSON.stringify issues
    const currentKey = `${currentPoints.length}-${currentPoints
      .map((f) => {
        const coords = f.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          // Round to avoid floating point precision issues
          return `${Math.round(coords[0] * 1000)},${Math.round(coords[1] * 1000)}`;
        }
        return f.properties?.id ?? '';
      })
      .join('|')}`;

    // Only update if content actually changed
    if (currentKey !== prevPendingPointsKeyRef.current) {
      prevPendingPointsKeyRef.current = currentKey;
      // Use the memoized collection which is already computed from pendingPoints
      if (pendingPointsCollection) {
        source.setData(pendingPointsCollection);
      }
    }
  }, [pendingPoints?.length ?? 0, pendingPointsCollection]);

  useMapRowSelection(mapRef, GROUPED_ROWS_LAYER_ID, {
    enabled: currentView === 'jobCreation' && groupedRowsCollection !== null,
  });
}

export { useMapLayers };


