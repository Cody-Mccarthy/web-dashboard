# MapView Usage Guide

Progressive examples for integrating Mapbox GL maps into React applications.

This guide walks through four progressively richer examples that build from a blank page to a production-ready integration. Each example is complete and runnable, showing how to layer in camera control, raster overlays, vector layers, and full state management.

**Prerequisites**

- React 18+
- TypeScript 5+
- Vite 4+
- Mapbox GL JS 3.0+
- TanStack Query 5+ (required for advanced examples)

> **Note:** All examples assume Mapbox environment variables are configured (for example `VITE_MAPBOX_TOKEN`). Replace placeholder values with your project configuration.

---

## 1. Blank Page — Basic React Setup

### 1.1 Overview

Start with the minimal React + Mapbox GL setup. This establishes the HTML container, loads the Mapbox GL CSS, and instantiates the map manually. The `MapView` component is not used yet; this is the foundation the remaining sections build upon.

### 1.2 Install Dependencies

Install the core Mapbox packages alongside React if you have not already:

```bash
pnpm add mapbox-gl
pnpm add -D @types/mapbox-gl
```

### 1.3 Import Mapbox CSS

Mapbox GL JS requires its stylesheet for controls, popups, and canvas rendering. Import it in your main entry file (`main.tsx` or `index.tsx`):

```typescript
import 'mapbox-gl/dist/mapbox-gl.css';
```

### 1.4 Basic Component

Create a standalone component to mount the map:

```tsx
import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN ?? 'YOUR_TOKEN';

const BasicMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [-120.452, 34.957],
      zoom: 10,
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return <div ref={containerRef} className='w-full h-screen' />;
};

export default BasicMap;
```

### 1.5 Key Concepts

- **Map lifecycle:** Initialize once, listen for the `'load'` event before adding layers, and clean up with `map.remove()` when unmounting.
- **Cleanup:** Omitting `map.remove()` leaks WebGL contexts, which eventually prevents additional maps from rendering.
- **Container sizing:** The map container must have explicit width and height (`w-full h-screen` in Tailwind) or Mapbox GL will render a blank canvas.

---

## 2. Just MapView — Using the `useMapView` Hook

### 2.1 Overview

The `useMapView` hook encapsulates map creation, cleanup, and LayerManager wiring. It returns refs that plug directly into the `MapView` component and exposes a `manager` for layer orchestration.

### 2.2 Import `MapView` and Hook

```tsx
import { useMemo } from 'react';
import MapView from '@/pages/Dashboard/components/MapView';
import { useMapView } from '@/pages/Dashboard/components/MapView/useMapView';
import { LayerManagerProvider } from '@/contexts/LayerManagerContext';
import { config } from '@/services/api/config';
```

### 2.3 Basic Component with `useMapView`

```tsx
import { useMemo } from 'react';
import MapView from '@/pages/Dashboard/components/MapView';
import { useMapView } from '@/pages/Dashboard/components/MapView/useMapView';
import { LayerManagerProvider } from '@/contexts/LayerManagerContext';
import { config } from '@/services/api/config';

const SimpleMapView: React.FC = () => {
  const {
    containerRef,
    mapRef,
    manager,
  } = useMapView({
    accessToken: config.mapboxToken,
    style: config.mapStyleUrl,
    center: [-120.452, 34.957],
    zoom: 10,
    minZoom: 0,
    maxZoom: 24,
  });

  const providerValue = useMemo(
    () => ({ manager }),
    [manager]
  );

  return (
    <LayerManagerProvider value={providerValue}>
      <MapView
        containerRef={containerRef}
        mapRef={mapRef}
        className='w-full h-screen'
      />
    </LayerManagerProvider>
  );
};

export default SimpleMapView;
```

### 2.4 `useMapView` Parameters

| Prop      | Type                                  | Required | Default              | Description                                                                 |
|-----------|---------------------------------------|----------|----------------------|-----------------------------------------------------------------------------|
| accessToken | `string`                            | ✅       | —                    | Mapbox access token used during map initialization.                         |
| style     | `string`                              | ❌       | `config.mapStyleUrl` | Style URL passed to the map constructor.                                    |
| center    | `[number, number]` (lng, lat)         | ❌       | `[-120.452, 34.957]` | Initial map center in WGS84 coordinates.                                    |
| zoom      | `number`                              | ❌       | `10`                 | Initial zoom level.                                                         |
| minZoom   | `number`                              | ❌       | `0`                  | Minimum zoom allowed for user interaction.                                  |
| maxZoom   | `number`                              | ❌       | `24`                 | Maximum zoom allowed for user interaction.                                  |
| bounds    | `[number, number, number, number]`    | ❌       | —                    | Fit the map to the supplied bounding box `[west, south, east, north]`.      |
| fly       | `boolean`                             | ❌       | `true`               | Use `map.flyTo` animations instead of `jumpTo` for camera changes.          |
| moveSeq   | `number`                              | ❌       | —                    | Increment to force camera re-evaluation even if bounds values are stable.   |
| pin       | `PinConfig`                           | ❌       | —                    | Optional pin marker configuration used by the Dashboard implementation.     |

### 2.5 Camera Control

- Control the camera directly via `center`/`zoom` or fit a region via `bounds`.
- Increment `moveSeq` when you want to re-run the camera animation with the same bounds values.
- Bounds follow `[west, south, east, north]` order in WGS84 degrees.

```tsx
const [center, setCenter] = useState<[number, number]>([-120.452, 34.957]);

const mapView = useMapView({
  accessToken: config.mapboxToken,
  center,
  zoom: 9.5,
  moveSeq,
});
```

### 2.6 LayerManager Access

`manager` is `null` until the underlying Mapbox style finishes loading. Use the context helper inside descendants:

```tsx
import { useLayerManager } from '@/contexts/LayerManagerContext';

const CustomLayerControls: React.FC = () => {
  const manager = useLayerManager();

  useEffect(() => {
    if (!manager) {
      return;
    }
    manager.addLayer({
      id: 'example-layer',
      type: 'fill',
      sourceId: 'example-source',
      paint: { 'fill-color': '#3388ff', 'fill-opacity': 0.25 },
    });
  }, [manager]);

  return null;
};
```

---

## 3. Adding Raster Tiles

### 3.1 Overview

Raster overlays provide imagery such as field health, elevation, or analytics output. The map integrates raster layers declaratively—just supply a tile URL template and optional zoom bounds.

### 3.2 Raster URL Template

Tile servers typically expose `{z}/{x}/{y}` placeholders:

```
https://tiles.example.com/raster/{z}/{x}/{y}.png?field=FIELD_ID
```

- `{z}` — zoom level.
- `{x}` — tile column.
- `{y}` — tile row.
- Substitute field identifiers (`FIELD_ID`) to request field-specific imagery.

### 3.3 Component with Raster

```tsx
import { useMemo, useState } from 'react';
import MapView from '@/pages/Dashboard/components/MapView';
import { useMapView } from '@/pages/Dashboard/components/MapView/useMapView';
import { LayerManagerProvider } from '@/contexts/LayerManagerContext';
import { config } from '@/services/api/config';

const RasterMapView: React.FC = () => {
  const [fieldId, setFieldId] = useState<string | null>('betteravia-field-001');
  const [moveSeq, setMoveSeq] = useState(0);

  const {
    containerRef,
    mapRef,
    manager,
  } = useMapView({
    accessToken: config.mapboxToken,
    center: [-120.452, 34.957],
    zoom: 12,
    moveSeq,
  });

  const rasterUrl = fieldId
    ? config.rasterTileUrlTemplate.replace('{FIELD_ID}', fieldId)
    : undefined;

  const bounds = fieldId
    ? [-120.62, 34.84, -120.33, 35.06]
    : undefined;

  const providerValue = useMemo(
    () => ({ manager }),
    [manager]
  );

  const handleSelectField = (nextFieldId: string) => {
    setFieldId(nextFieldId);
    setMoveSeq((seq) => seq + 1);
  };

  return (
    <LayerManagerProvider value={providerValue}>
      <div className='flex h-screen'>
        <aside className='w-64 border-r border-gray-200 p-4 space-y-2'>
          <h2 className='text-base font-semibold'>Fields</h2>
          <button
            type='button'
            className='w-full rounded border border-gray-300 px-2 py-1 text-left'
            onClick={() => handleSelectField('betteravia-field-001')}
          >
            Betteravia 001
          </button>
          <button
            type='button'
            className='w-full rounded border border-gray-300 px-2 py-1 text-left'
            onClick={() => handleSelectField('betteravia-field-002')}
          >
            Betteravia 002
          </button>
        </aside>
        <MapView
          containerRef={containerRef}
          mapRef={mapRef}
          className='flex-1'
          bounds={bounds}
          rasterUrl={rasterUrl}
          rasterMinZoom={10}
          rasterMaxZoom={18}
          moveSeq={moveSeq}
        />
      </div>
    </LayerManagerProvider>
  );
};

export default RasterMapView;
```

### 3.4 Raster Props

| Prop           | Type     | Required | Default | Description                                                                 |
|----------------|----------|----------|---------|-----------------------------------------------------------------------------|
| rasterUrl      | `string` | ❌       | —       | Tile URL template. When `undefined`, the raster layer is removed.           |
| rasterMinZoom  | `number` | ❌       | `0`     | Minimum zoom level for raster visibility.                                   |
| rasterMaxZoom  | `number` | ❌       | `24`    | Maximum zoom level for raster visibility.                                   |

Raster layers are added via the LayerManager under the `raster` group beneath vector overlays. When `rasterUrl` is cleared, the LayerManager automatically removes the raster source and layer.

### 3.5 Bounds Integration

- Derive bounds from the field metadata, then increment `moveSeq` to retrigger camera animation.
- Bounds use `[west, south, east, north]` ordering.
- `moveSeq` is optional but recommended when toggling between fields that share identical bounds.

---

## 4. Full Integration with Fields API and State

### 4.1 Overview

This production-ready example mirrors the Dashboard implementation. It combines TanStack Query for data fetching, Zustand for UI state, custom hooks for zone extraction, and declarative vector layer configuration.

### 4.2 Setup State Management

```tsx
import { create } from 'zustand';

type LayerVisibility = Record<string, boolean>;

interface DashboardState {
  selectedFieldId: string | null;
  setSelectedFieldId: (fieldId: string | null) => void;
  layerVisibility: LayerVisibility;
  toggleLayer: (layerId: string) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  selectedFieldId: null,
  setSelectedFieldId: (fieldId) => set({ selectedFieldId: fieldId }),
  layerVisibility: {},
  toggleLayer: (layerId) =>
    set((state) => {
      const next = { ...state.layerVisibility };
      next[layerId] = !(next[layerId] ?? true);
      return { layerVisibility: next };
    }),
}));
```

### 4.3 Fetch Fields Data

```tsx
import { useMemo } from 'react';
import { useFieldsQuery } from '@/services/fields/fields.queries';

const { data: fields = [], isLoading, error } = useFieldsQuery();

if (isLoading) {
  return <div className='p-4 text-sm'>Loading fields…</div>;
}

if (error) {
  return <div className='p-4 text-sm text-red-600'>Error: {error.message}</div>;
}

const selectedField = useMemo(
  () => fields.find((field) => field.id === selectedFieldId) ?? null,
  [fields, selectedFieldId]
);
```

### 4.4 Extract Zones

```tsx
import { useZoneExtraction } from '@/hooks/useZoneExtraction';

const {
  coreLayers,
  zones,
  rowLayers,
  allLayerIds,
} = useZoneExtraction(selectedField);
```

- `zones` returns validated GeoJSON FeatureCollections for each zone category.
- `coreLayers` includes derived layers such as field outlines and reference lines.
- `rowLayers` provides preconfigured row geometry layers when available.

### 4.5 Build Vector Layers

```tsx
import { useMemo } from 'react';
import { LayerConfig, SourceConfig } from '@/types/map/layer';
import { getZoneColor } from '@/pages/Dashboard/utils/colors';

const treatmentBlockSourceId = 'treatment-blocks';

const treatmentBlockSource: SourceConfig = {
  id: treatmentBlockSourceId,
  type: 'geojson',
  data: {
    type: 'FeatureCollection',
    features: fields.flatMap((field) =>
      field.treatmentBlocks.map((block) => ({
        type: 'Feature',
        geometry: block.block_boundary.geometry,
        properties: {
          field_id: field.id,
          block_id: block.block_id,
        },
      }))
    ),
  },
};

const treatmentBlockLayers: LayerConfig[] = [
  {
    id: 'treatment-blocks-fill',
    type: 'fill',
    sourceId: treatmentBlockSourceId,
    paint: {
      'fill-color': '#2b7bff',
      'fill-opacity': 0.12,
    },
    layout: {},
    beforeId: 'row-geometries-line',
  },
  {
    id: 'treatment-blocks-outline',
    type: 'line',
    sourceId: treatmentBlockSourceId,
    paint: {
      'line-color': '#2b7bff',
      'line-width': 1.5,
    },
    layout: {},
    beforeId: 'row-geometries-line',
  },
];

const zoneLayers: LayerConfig[] = useMemo(
  () =>
    Object.entries(zones ?? {}).flatMap(([zoneKey, featureCollection]) => {
      if (!featureCollection) {
        return [];
      }

      const color = getZoneColor(zoneKey);
      const sourceId = `zone-${zoneKey}`;

      return [
        {
          id: `${sourceId}-fill`,
          type: 'fill',
          sourceId,
          paint: {
            'fill-color': color.fill,
            'fill-opacity': 0.18,
          },
          group: 'zones',
          beforeId: 'row-geometries-line',
        },
        {
          id: `${sourceId}-outline`,
          type: 'line',
          sourceId,
          paint: {
            'line-color': color.outline,
            'line-width': 1.2,
          },
          group: 'zones',
          beforeId: 'row-geometries-line',
        },
      ];
    }),
  [zones]
);
```

Merge layer arrays with `coreLayers` and `rowLayers`:

```tsx
const vectorSources = useMemo<Record<string, SourceConfig>>(
  () => ({
    [treatmentBlockSourceId]: treatmentBlockSource,
    ...(coreLayers?.sources ?? {}),
    ...(rowLayers?.sources ?? {}),
    ...Object.entries(zones ?? {}).reduce<Record<string, SourceConfig>>(
      (acc, [zoneKey, featureCollection]) => {
        if (!featureCollection) {
          return acc;
        }
        const sourceId = `zone-${zoneKey}`;
        acc[sourceId] = {
          id: sourceId,
          type: 'geojson',
          data: featureCollection,
        };
        return acc;
      },
      {}
    ),
  }),
  [coreLayers?.sources, rowLayers?.sources, zones]
);

const vectorLayers = useMemo<LayerConfig[]>(
  () => [
    ...(coreLayers?.layers ?? []),
    ...treatmentBlockLayers,
    ...zoneLayers,
    ...(rowLayers?.layers ?? []),
  ],
  [coreLayers?.layers, zoneLayers, rowLayers?.layers]
);
```

### 4.6 Complete Component

```tsx
import { useMemo, useState } from 'react';
import MapView from '@/pages/Dashboard/components/MapView';
import { useMapView } from '@/pages/Dashboard/components/MapView/useMapView';
import { LayerManagerProvider } from '@/contexts/LayerManagerContext';
import { useLayerManager } from '@/contexts/LayerManagerContext';
import { config } from '@/services/api/config';
import { useFieldsQuery } from '@/services/fields/fields.queries';
import { useZoneExtraction } from '@/hooks/useZoneExtraction';
import { getZoneColor } from '@/pages/Dashboard/utils/colors';
import { useDashboardStore } from './useDashboardStore';

const DashboardMap: React.FC = () => {
  const [moveSeq, setMoveSeq] = useState(0);
  const selectedFieldId = useDashboardStore((state) => state.selectedFieldId);
  const setSelectedFieldId = useDashboardStore((state) => state.setSelectedFieldId);
  const layerVisibility = useDashboardStore((state) => state.layerVisibility);
  const toggleLayer = useDashboardStore((state) => state.toggleLayer);

  const { data: fields = [], isLoading, error } = useFieldsQuery();

  const selectedField = useMemo(
    () => fields.find((field) => field.id === selectedFieldId) ?? null,
    [fields, selectedFieldId]
  );

  const {
    coreLayers,
    zones,
    rowLayers,
    allLayerIds,
  } = useZoneExtraction(selectedField);

  const treatmentBlockFeatures = useMemo(
    () =>
      fields.flatMap((field) =>
        field.treatmentBlocks.map((block) => ({
          type: 'Feature' as const,
          geometry: block.block_boundary.geometry,
          properties: {
            field_id: field.id,
            block_id: block.block_id,
          },
        }))
      ),
    [fields]
  );

  const vectorSources = useMemo(() => {
    const sources = coreLayers?.sources ? { ...coreLayers.sources } : {};

    sources['treatment-blocks'] = {
      id: 'treatment-blocks',
      type: 'geojson',
      data: {
        type: 'FeatureCollection' as const,
        features: treatmentBlockFeatures,
      },
    };

    if (rowLayers?.sources) {
      Object.assign(sources, rowLayers.sources);
    }

    Object.entries(zones ?? {}).forEach(([zoneKey, featureCollection]) => {
      if (!featureCollection) {
        return;
      }
      sources[`zone-${zoneKey}`] = {
        id: `zone-${zoneKey}`,
        type: 'geojson',
        data: featureCollection,
      };
    });

    return sources;
  }, [coreLayers?.sources, rowLayers?.sources, treatmentBlockFeatures, zones]);

  const vectorLayers = useMemo(() => {
    const layers = coreLayers?.layers ? [...coreLayers.layers] : [];

    layers.push(
      {
        id: 'treatment-blocks-fill',
        type: 'fill',
        sourceId: 'treatment-blocks',
        paint: {
          'fill-color': '#2b7bff',
          'fill-opacity': 0.12,
        },
        beforeId: 'row-geometries-line',
      },
      {
        id: 'treatment-blocks-outline',
        type: 'line',
        sourceId: 'treatment-blocks',
        paint: {
          'line-color': '#2b7bff',
          'line-width': 1.5,
        },
        beforeId: 'row-geometries-line',
      }
    );

    Object.entries(zones ?? {}).forEach(([zoneKey, featureCollection]) => {
      if (!featureCollection) {
        return;
      }
      const color = getZoneColor(zoneKey);
      layers.push(
        {
          id: `zone-${zoneKey}-fill`,
          type: 'fill',
          sourceId: `zone-${zoneKey}`,
          paint: {
            'fill-color': color.fill,
            'fill-opacity': 0.18,
          },
          group: 'zones',
          beforeId: 'row-geometries-line',
        },
        {
          id: `zone-${zoneKey}-outline`,
          type: 'line',
          sourceId: `zone-${zoneKey}`,
          paint: {
            'line-color': color.outline,
            'line-width': 1.2,
          },
          group: 'zones',
          beforeId: 'row-geometries-line',
        }
      );
    });

    if (rowLayers?.layers) {
      layers.push(...rowLayers.layers);
    }

    return layers;
  }, [coreLayers?.layers, rowLayers?.layers, zones]);

  const bounds = selectedField?.bounds ?? null;
  const rasterUrl = selectedField
    ? config.rasterTileUrlTemplate.replace('{FIELD_ID}', selectedField.id)
    : undefined;

  const {
    containerRef,
    mapRef,
    manager,
  } = useMapView({
    accessToken: config.mapboxToken,
    style: config.mapStyleUrl,
    bounds: bounds ?? undefined,
    fly: true,
    moveSeq,
    minZoom: 7,
    maxZoom: 20,
  });

  const providerValue = useMemo(
    () => ({ manager }),
    [manager]
  );

  const handleSelectField = (fieldId: string) => {
    setSelectedFieldId(fieldId);
    setMoveSeq((seq) => seq + 1);
  };

  if (isLoading) {
    return <div className='p-4 text-sm'>Loading fields…</div>;
  }

  if (error) {
    return <div className='p-4 text-sm text-red-600'>Error: {error.message}</div>;
  }

  return (
    <LayerManagerProvider value={providerValue}>
      <div className='flex h-screen'>
        <aside className='w-80 border-r border-gray-200 p-4 space-y-4 overflow-y-auto'>
          <section>
            <h2 className='text-base font-semibold'>Field Selection</h2>
            <ul className='mt-2 space-y-1'>
              {fields.map((field) => (
                <li key={field.id}>
                  <button
                    type='button'
                    className={`w-full rounded border px-2 py-1 text-left ${
                      field.id === selectedFieldId ? 'border-blue-500 bg-blue-50' : 'border-gray-300'
                    }`}
                    onClick={() => handleSelectField(field.id)}
                  >
                    {field.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className='text-base font-semibold'>Layer Visibility</h2>
            <LayerVisibilityControls
              layerIds={allLayerIds}
              layerVisibility={layerVisibility}
              toggleLayer={toggleLayer}
            />
          </section>
        </aside>
        <MapView
          containerRef={containerRef}
          mapRef={mapRef}
          className='flex-1'
          bounds={bounds ?? undefined}
          rasterUrl={rasterUrl}
          rasterMinZoom={12}
          rasterMaxZoom={19}
          moveSeq={moveSeq}
          vectorSources={vectorSources}
          vectorLayers={vectorLayers}
          selectableLayerIds={['treatment-blocks-fill', 'row-geometries-line']}
          layerVisibility={layerVisibility}
        />
      </div>
    </LayerManagerProvider>
  );
};

interface LayerVisibilityControlsProps {
  layerIds: string[];
  layerVisibility: Record<string, boolean>;
  toggleLayer: (layerId: string) => void;
}

const LayerVisibilityControls: React.FC<LayerVisibilityControlsProps> = ({
  layerIds,
  layerVisibility,
  toggleLayer,
}) => {
  const manager = useLayerManager();

  return (
    <div className='space-y-2'>
      {layerIds.map((layerId) => {
        const isChecked = layerVisibility[layerId] ?? true;
        return (
          <label key={layerId} className='flex items-center gap-2 text-sm'>
            <input
              type='checkbox'
              checked={isChecked}
              onChange={() => {
                toggleLayer(layerId);
                manager?.toggleVisibility(layerId);
              }}
            />
            <span>{layerId}</span>
          </label>
        );
      })}
    </div>
  );
};

export default DashboardMap;
```

### 4.7 Layer Visibility Control

- Maintain a single source of truth in Zustand for UI components.
- Immediately reflect UI changes on the map by calling `manager.toggleVisibility(layerId)`.
- `layerVisibility` maps layer IDs to booleans; missing entries default to `true`.

### 4.8 `MapView` Props

| Prop                 | Type                                           | Required | Default | Description                                                                                 |
|----------------------|------------------------------------------------|----------|---------|---------------------------------------------------------------------------------------------|
| containerRef         | `React.RefObject<HTMLDivElement>`              | ✅       | —       | Ref to the map container div created by `useMapView`.                                       |
| mapRef               | `React.RefObject<mapboxgl.Map>`                | ✅       | —       | Ref to the Mapbox GL `Map` instance managed by `useMapView`.                                |
| className            | `string`                                       | ❌       | —       | CSS classes applied to the container element.                                               |
| bounds               | `[number, number, number, number]`             | ❌       | —       | Camera target bounding box `[west, south, east, north]` in WGS84 degrees.                   |
| rasterUrl            | `string`                                       | ❌       | —       | Tile URL template for raster overlays (`{z}/{x}/{y}` placeholders supported).               |
| rasterMinZoom        | `number`                                       | ❌       | `0`     | Minimum zoom for raster visibility.                                                         |
| rasterMaxZoom        | `number`                                       | ❌       | `24`    | Maximum zoom for raster visibility.                                                         |
| fly                  | `boolean`                                      | ❌       | `true`  | Enables smooth fly animations for camera transitions.                                       |
| moveSeq              | `number`                                       | ❌       | —       | Increment to force re-applying camera adjustments.                                          |
| vectorSources        | `Record<string, SourceConfig>`                 | ❌       | —       | Declarative definition of GeoJSON sources keyed by source ID.                               |
| vectorLayers         | `LayerConfig[]`                                | ❌       | —       | Declarative vector layers (fill, line, symbol, etc.) managed by the LayerManager.           |
| selectableLayerIds   | `string[]`                                     | ❌       | —       | Layer IDs configured for feature selection interactions.                                    |
| onFeatureSelect      | `(feature: mapboxgl.MapboxGeoJSONFeature) => void` | ❌   | —       | Callback invoked when a selectable layer feature is clicked.                                |
| layerVisibility      | `Record<string, boolean>`                      | ❌       | —       | Visibility overrides keyed by layer ID; `true` shows, `false` hides.                        |

---

## 5. Integration Notes

### 5.1 LayerManager Integration

- `LayerManager` centralizes source and layer operations with a declarative API.
- Access via `useLayerManager()` inside components wrapped by `LayerManagerProvider`.
- Core methods: `addLayer`, `addLayers`, `addSource`, `toggleVisibility`, `removeLayer`, `clearAll`, `setOpacity`, `updateSource`.
- Example:

```tsx
const manager = useLayerManager();

useEffect(() => {
  if (!manager) {
    return;
  }
  manager.addLayers([
    {
      id: 'temperature-heatmap',
      type: 'heatmap',
      sourceId: 'temperature-source',
      paint: { 'heatmap-weight': ['get', 'value'] },
    },
  ]);
}, [manager]);
```

- Refer to `src/docs/ARCHITECTURE.md` section 10 for the full LayerManager deep dive.

### 5.2 Common Patterns

- **Field Selection with Camera Movement:** Track the selected field ID, derive bounds, and bump `moveSeq` to animate the camera.
- **Dynamic Raster Tiles:** Build tile URLs from the current field and clear the prop to remove the raster.
- **Vector Layer Updates:** Use `useMemo` to regenerate layer arrays when dependencies change; prefer `manager.updateSource` for large GeoJSON updates to avoid full re-creation.

### 5.3 Performance Tips

- Keep feature counts per layer below ~1,000 for smooth WebGL rendering.
- Memoize heavy computations (GeoJSON construction, layer arrays).
- Use `manager.toggleVisibility` instead of removing/re-adding layers to preserve order.
- Batch additions with `manager.addLayers` for consistent ordering and fewer style updates.
- Use `manager.updateSource` to patch data without reinitializing the source.

### 5.4 Common Pitfalls

- **Container sizing:** Ensure the map container has explicit dimensions; otherwise the canvas stays blank.
- **Bounds format:** Always `[west, south, east, north]`; mixing formats results in inverted views.
- **Manager null check:** Guard LayerManager calls until it initializes to avoid `null` dereferences.
- **Layer IDs:** Must be globally unique; namespace by feature (`field-123-zone-fill`) to avoid clashes.
- **Source reuse:** Multiple layers can share a source; LayerManager cleans up sources when the last layer is removed.
- **Style loading:** Wait for the map style to load (handled by `useMapView`) before calling Mapbox APIs directly.

### 5.5 Debugging

- Manager logs actions automatically in development (`import.meta.env.DEV`).
- Inspect layer order:

```typescript
mapRef.current?.getStyle().layers?.map((layer) => layer.id);
```

- Query rendered features:

```typescript
mapRef.current?.queryRenderedFeatures(point, { layers: ['layer-id'] });
```

- Validate sources:

```typescript
mapRef.current?.getSource('source-id');
```

- Inspect visibility:

```typescript
mapRef.current?.getLayoutProperty('layer-id', 'visibility');
```

---

## 6. Related Documentation

- `src/docs/ARCHITECTURE.md` — LayerManager architecture (sections 6 & 10).
- `src/STYLING_GUIDE.md` — Zone color palette and visual guidelines.
- `src/types/map/layer.ts` — `LayerConfig`, `SourceConfig`, and related types.
- `src/lib/map/LayerManager.ts` — Full LayerManager implementation.
- `src/pages/Dashboard/index.tsx` — Production integration example.

---

### Code Snippet Guidelines Recap

- All snippets are TypeScript/TSX with explicit imports.
- Two-space indentation, single quotes, semicolons.
- Realistic Betteravia coordinates and example field IDs.
- Loading and error states included where applicable.
- Inline comments highlight key concepts when necessary.


