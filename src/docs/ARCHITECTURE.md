## 1. Introduction

TRIC Dashboard delivers agricultural field visualization and decision support tools. The application is built with React 19, TypeScript, and Vite for a modern, fast developer experience. TanStack Query manages server state, Zustand covers client state, Mapbox GL JS powers spatial rendering, and Tailwind CSS provides an industrial-styled design system. The architecture favors clear separation of concerns, predictable data flows, and strong type safety throughout the stack.

## 2. Project Structure

- `/src/app`: top-level application shell, routing, providers
- `/src/components`: shared UI primitives (buttons, forms, layout atoms)
- `/src/hooks`: reusable logic extracted from components
- `/src/lib`: framework integrations and third-party utilities
- `/src/pages`: route-level feature modules (Dashboard, Auth, Settings)
- `/src/services`: API clients, query functions, and integration glue
- `/src/stores`: Zustand stores (global and page-scoped)
- `/src/types`: organized type definitions (`api`, `domain`, `ui`)

Files use kebab-case; React components follow PascalCase exports. Barrel `index.ts` files expose feature surfaces while hiding folder internals, keeping imports short (`@/pages/Dashboard/views`).

## 3. State Management

- **Server State (TanStack Query)**: Query keys follow `['fields', params]` naming; background refetch keeps data fresh without blocking UI. Cached data hydrates widgets instantly when users revisit fields.
- **Client State (Zustand)**: Global stores (e.g., `theme-store`) manage cross-page concerns; page stores (e.g., `dashboard-store`, `map-store`) isolate feature logic to avoid cross-talk.
- **Selector Pattern**: Components subscribe via memoized selectors (`useDashboardStore(selectLayerVisibility)`) to eliminate unnecessary re-renders.
- **Per-Field State**: Layer visibility lives in `layerVisibilityByField`, ensuring each field maintains its own toggles when the user switches context.

## 4. Type System

- **API Types (`types/api/`)**: Reflect raw backend contracts, including GeoJSON geometries and request payloads.
- **Domain Types (`types/domain/`)**: Normalize API responses into business objects (`Field`, `Source`), removing transport-specific noise.
- **UI Types (`types/ui/`)**: Capture component props and view registry metadata.
- **Type Flow**: API → normalization utilities → domain objects → UI components, guaranteeing compile-time safety across the pipeline.

## 5. Data Flow

- **Field Data Pipeline**: REST endpoints → `fields.api.ts` normalization → `Field` domain entities → Dashboard props → MapView layers. The fields service is the sole data source; the legacy `services/sources` module has been removed after the migration to `/api/v1/field-info`.
- **HTTP Client**: `@/lib/api-client` is the standard client for all services. Deprecated helpers (`services/api/http.ts`, `lib/http.ts`) have been deleted to keep integrations consistent and type-safe.
- **Zone Extraction**: `Field.zones` feeds `useZoneExtraction`, validating GeoJSON and returning core layers, dynamic zones, and derived identifiers.
- **Layer Rendering**: Dashboard memoizes sources/layers; MapView receives consolidated props; `useMapLayers` applies them to Mapbox with deterministic ordering.

## 6. Layer Control System

### 6.1 Overview

Layer controls let users toggle treatment blocks, row geometries, and zone overlays without mutating the underlying data. State updates propagate instantly to Mapbox, improving readability during analysis.

### 6.2 Components

- **LayerControlView** (`pages/Dashboard/views/LayerControlView/index.tsx`): Widget with collapsible header, dynamic checklist of core layers and discovered zones, inline icons, color swatches, responsive collapse defaults, and accessibility affordances (ARIA labels, keyboard navigation).

### 6.3 State Management

- **`dashboard-store.ts`**:
  - `layerVisibilityByField: Record<string, Record<string, boolean>>`
  - `initializeLayerVisibilityForField(fieldId, layerIds)`
  - `toggleLayer(layerId)`
  - `selectLayerVisibilityForSelectedField`
- Per-field state prevents visibility leakage between unrelated fields.

### 6.4 Zone Discovery

- **`useZoneExtraction` (`hooks/useZoneExtraction.ts`)**:
  - Validates GeoJSON FeatureCollections.
  - Returns `{ coreLayers, zones, allLayerIds }` with consistently normalized keys.
  - Core layers remain constant (`treatment-blocks`, `row-geometries`); zones are discovered dynamically (parking, hazard, fuel, road, water, etc.).
  - Utilities render friendly labels (`Parking Zones`, `Fuel Station Zones`).

### 6.5 Map Integration

- **Dashboard (`pages/Dashboard/index.tsx`)**:
  - Memoizes zone sources/layers; caps each collection to 500 features.
  - Normalizes zone identifiers to safe Mapbox layer IDs.
  - Orders layers intentionally: raster → treatment blocks → zones → row geometries.
- **`useMapLayers` (`components/MapView/useMapLayers.ts`)**:
  - Reacts to `layerVisibility` changes and calls `map.setLayoutProperty`.
  - Synchronizes both fill and outline layers for each zone key.
  - Cleans up when sources disappear to prevent stale Mapbox state.

### 6.6 Styling

- **`pages/Dashboard/utils/colors.ts`** defines `ZONE_COLORS` and `getZoneColor`, producing fill/outline pairs (parking: `#FDBA74`, hazard: `#EF4444`, fuel: `#10B981`, road: `#6B7280`, water: `#3B82F6`). Unknown zones fall back to neutral gray.
- Widget aesthetics adhere to the industrial theme: sharp 4px corners, solid backgrounds, palette-driven typography, and purposeful focus rings.
- Checkboxes leverage palette tokens for hover, active, and focus states.

### 6.7 Data Flow Diagram

```mermaid
flowchart TD
  A[User selects field] --> B[Dashboard useZoneExtraction]
  B --> C{allLayerIds}
  C --> D[initializeLayerVisibilityForField]
  D --> E[layerVisibilityByField[fieldId]]
  E --> F[LayerControlView renders checkboxes]
  F --> G[User toggles checkbox]
  G --> H[toggleLayer(layerId)]
  H --> I[layerVisibility updated]
  I --> J[MapView passes visibility to useMapLayers]
  J --> K[setLayoutProperty visible/none]
  K --> L[Map layer updates instantly]
```

### 6.8 Performance Considerations

- Capped zone features (500) prevent runaway layer sizes.
- `setLayoutProperty` avoids destroying/re-creating layers, eliminating flicker.
- Selector-based subscriptions minimize component re-renders.
- Memoized sources/layers recompute only when relevant dependencies change.

### 6.9 Extensibility

- New zone types appear automatically once delivered by the backend.
- Icons extend via `renderIcon` helper in `LayerControlView`.
- Future enhancements: opacity sliders, bulk show/hide, layer ordering, customizable colors, persistent user preferences.

## 7. View Registry Pattern

`views/registry.ts` maintains a typed registry of widgets with `id`, `component`, `displayName`, and `description`. `getView<TProps>(id)` retrieves components with enforced prop contracts. Registered views include `fieldInfo`, `rowGeometries`, `layerControls`, and `test`, enabling isolated development with runtime configurability. Reusable widgets now live under `pages/Dashboard/components` (e.g., `FieldInfoWidget`, `RowGeometriesWidget`, `TestView`), ensuring a single registry implementation in `pages/Dashboard/views`.

## 8. Component Patterns

- **Widget system**: Sizing uses `1x1`, `2x1`, `1x2`, `2x2`; containers deliver consistent padding, headers, and surface styling.
- **Layout containers**: `MapSidebar` manages desktop grids; `MapMobileWidgets` delivers mobile drawers with swipe gestures.
- **Custom hooks**: `useMapView`, `useMapLayers`, `useZoneExtraction`, `useClickOutside` encapsulate complex logic for reusability.
- **Inline SVG icons**: Embedded directly inside components for performance and theming control.

## 9. Styling System

- Palette defined via CSS variables exposed as Tailwind utilities (`palette-bg`, `palette-primary`, etc.).
- Industrial aesthetic: sharp corners, solid fills, accent borders signalling selection.
- Responsive design: mobile-first with `md:` overrides for desktop refinement.

## 10. LayerManager: Centralized Layer Management

### 10.1 Overview

LayerManager encapsulates all imperative Mapbox GL layer and source operations behind a declarative API. It eliminates repetitive boilerplate, automatically creates sources from config, maintains group-based ordering, manages layer visibility, and surfaces detailed logging in development. The class is framework-agnostic and integrates with React via a provider so components only interact with the high-level API.

### 10.2 Core Concepts

**LayerConfig Interface**

- Declarative layer definition covering Mapbox GL properties (id, type, source, paint, layout, minzoom, maxzoom).
- `sourceConfig` enables inline source creation (GeoJSON FeatureCollections, raster tiles, vector tiles).
- `group` determines stacking order using predefined buckets (`raster`, `vector-base`, `zones`, `rows`, `overlays`).
- `beforeId` allows manual anchoring when precise positioning is required (overrides group ordering).
- `visible` sets the initial visibility state (defaults to `true`).
- `metadata` stores custom key-value pairs for app logic (zone type, block ID, etc.).

**Layer Groups**

- `raster`: Imagery and elevation, rendered at the bottom.
- `vector-base`: Treatment blocks and other base vectors, above raster.
- `zones`: Parking, hazard, fuel, road, and water overlays.
- `rows`: Row geometry layers that overlay zones.
- `overlays`: Labels, measurements, and drawings displayed on top.
- When `beforeId` is undefined, the manager finds the first layer in the next group and inserts before it.

### 10.3 Public API

- `addLayer(config: LayerConfig)`: Adds a layer, creating its source if needed, selecting the right anchor via group ordering or explicit `beforeId`, waiting for the style to load, and tracking internal metadata.
- `addLayers(configs: LayerConfig[])`: Adds a batch of layers (e.g., fill/outline pairs) while maintaining consistent ordering.
- `toggleVisibility(id: string, visible?: boolean)`: Toggles or sets visibility, automatically handling fill/outline pairs (`parking-fill`, `parking-outline`) and row pairs (`row-geometries-line`, `row-geometries-fill`).
- `removeLayer(id: string)`: Removes a layer, cleans up the source if no other layer references it, and updates ordering metadata.
- `clearAll(exceptGlobal?: string[])`: Removes all tracked layers except those explicitly retained (e.g., treatment blocks when switching fields).
- `isVisible(id: string)`: Returns the current visibility state (`true` if layout visibility is not `'none'`).
- `getAllLayers()`: Returns tracked `LayerConfig` instances for debugging and testing.
- `validateLayers()`: Logs missing sources, empty FeatureCollections, and emits a summary of the validation pass.

### 10.4 Private Implementation

- `addSource(config: SourceConfig)`: Registers GeoJSON, raster, or vector sources, carrying over optional metadata (bounds, minzoom, tileSize, attribution).
- `getGroupAnchor(group: LayerGroup)`: Walks the ordered groups to find the next populated group and returns its first layer ID as the anchor.
- `updateOrder(id, group, action, beforeId)`: Maintains internal group arrays so future layers can compute anchors without scanning Mapbox state.

### 10.5 Integration with React

- `LayerManagerContext` exposes the manager via React context (`useLayerManager()` hook).
- `useMapView` instantiates LayerManager after the Mapbox map emits `load`, storing it in state for consumers.
- `useMapLayers` converts zone and vector definitions into `LayerConfig` objects and delegates to `addLayer`, `addLayers`, `toggleVisibility`, and `clearAll`, replacing hundreds of lines of imperative Mapbox code.
- `LayerControlView` consumes the manager to toggle visibility and keep UI state synchronized with the map.

### 10.6 Developer Experience Benefits

**Before LayerManager (Imperative)**

```typescript
// Manual source creation
if (!map.getSource('parking-source')) {
  map.addSource('parking-source', { type: 'geojson', data: parkingFeatures })
}

// Manual anchor computation
const firstSymbolLayerId = map.getStyle().layers?.find(l => l.type === 'symbol')?.id
const beforeId = firstSymbolLayerId ?? undefined

// Manual layer addition
map.addLayer(
  {
    id: 'parking-fill',
    type: 'fill',
    source: 'parking-source',
    paint: { 'fill-color': '#FDBA74', 'fill-opacity': 0.3 },
    layout: { visibility: 'visible' },
  },
  beforeId,
)

// Manual visibility toggle (must handle pairs)
map.setLayoutProperty('parking-fill', 'visibility', 'none')
map.setLayoutProperty('parking-outline', 'visibility', 'none')

// Manual cleanup (must track added layers)
if (map.getLayer('parking-fill')) map.removeLayer('parking-fill')
if (map.getLayer('parking-outline')) map.removeLayer('parking-outline')
if (map.getSource('parking-source')) map.removeSource('parking-source')
```

**After LayerManager (Declarative)**

```typescript
// Single declarative call
manager.addLayer({
  id: 'parking-fill',
  type: 'fill',
  source: 'parking-source',
  sourceConfig: { id: 'parking-source', type: 'geojson', data: parkingFeatures },
  group: 'zones',
  paint: { 'fill-color': '#FDBA74', 'fill-opacity': 0.3 },
})

// Automatic pair handling
manager.toggleVisibility('parking', false)

// Automatic cleanup
manager.clearAll(['treatment-blocks-fill', 'treatment-blocks-outline'])
```

Key improvements: no manual source existence checks, no anchor juggling, automatic fill/outline pairing, centralized cleanup, automatic style-load handling, and a dramatic reduction in code (hundreds of lines removed from `useMapLayers`).

### 10.7 Testing Strategy

- **Unit tests** (`src/lib/map/LayerManager.test.ts`): Mock Mapbox Map, cover all public methods, assert ordering, validation, source cleanup, and edge cases (empty features, missing sources, fill/outline pairs).
- **Integration tests** (`src/__tests__/layer-control.integration.test.tsx`): Extend `FakeMap` to mimic Mapbox, verify LayerConfig-driven additions, ordering (`raster < vector-base < zones < rows`), visibility toggles, global layer preservation, and validation warnings.

### 10.8 Performance Characteristics

- Memory usage: O(n) maps for layers and sources, plus O(n) group order tracking.
- Time complexity: `addLayer` O(1) plus constant group walk, `toggleVisibility` O(k) where k is related layers, `removeLayer` O(n) to check reuse, `clearAll` O(m) for removed layers.
- Optimizations: ES6 Maps for O(1) lookups, cached group ordering avoids scanning Mapbox style, batch operations reduce layout recalculations, visibility toggles reuse layers.

### 10.9 Future Enhancements

- Planned: opacity controls (`setOpacity`), dynamic reordering (`moveLayer`), inline source updates (`updateSource`), group queries (`getLayersByGroup`), and LayerManager events (`on('layerAdded')`).
- Considered: layer templates, custom validation hooks, undo/redo stacks, and serialization for persistence.

## 11. Testing Strategy

- **Integration tests**:
  - Select field → expect `LayerControlView` to appear with correct layers.
  - Toggle layer → assert Mapbox layer visibility flips.
  - Switch fields → verify visibility resets to defaults.
  - Clear selection → ensure widget hides in overview mode.
  - Field without zones → confirm only core layers render.
- **Tools**: React Testing Library for components; Playwright or Cypress for end-to-end map interactions.
- **Mocking**: Mock Mapbox GL JS in unit tests while reserving real maps for E2E to validate rendering.

## 12. Future Enhancements

- Layer opacity sliders for nuanced control.
- Global show/hide toggles.
- Drag-and-drop ordering to prioritize overlays.
- User-defined zone colors stored in preferences.
- Collapsible layer groups for large datasets.
- Persisted visibility profiles across sessions.


## 14. Job Creation Workflow

### 14.1 Overview

The job creation feature enables operators to schedule passes for robots by selecting grouped rows on a map. The workflow transforms field geometries into selectable groups, allows interactive selection via map interactions, creates passes from selections, and persists jobs to local storage. The system is designed to be intuitive for field operators while maintaining type safety and predictable state management.

### 14.2 Key Components

- **JobCreationView** (`pages/Dashboard/views/JobCreationView/index.tsx`): Main view orchestrating robot selection, group generation, and pass management widgets.
- **job-store** (`stores/pages/dashboard/job-store.ts`): Zustand store managing robot model, active selection, passes, grouped geometries, and job metadata.
- **job-geometry.ts** (`lib/map/job-geometry.ts`): Core algorithms for grouping rows by proximity or spacing, calculating bounding boxes, and generating GeoJSON FeatureCollections.
- **ControlsWidget** (`pages/Dashboard/components/widgets/ControlsWidget.tsx`): Buttons for creating passes and saving jobs with inline error feedback.
- **PassList** (`pages/Dashboard/components/widgets/PassList.tsx`): Widget displaying created passes with edit, reorder, and delete capabilities.
- **useMapRowSelection** (`hooks/useMapRowSelection.ts`): Hook handling map click interactions to select/deselect grouped rows.

### 14.3 Data Flow

The job creation workflow follows this sequence:

1. **Field Selection**: User selects a field from the FieldSelector, triggering Dashboard to render JobCreationView.
2. **Robot Model Selection**: Operator selects a robot model from the dropdown, which determines row spacing (e.g., 6 rows per pass).
3. **Group Generation**: Clicking "Generate Groups" calls `createGroupedRowFeatures`, which:
   - Groups rows by spatial proximity (default) or sequential row_id
   - Calculates bounding box polygons for each group
   - Returns a GeoJSON FeatureCollection with row identifiers in `properties.rows`
   - Stores the result in `job-store.groupedGeometries`
4. **Map Rendering**: `useMapLayers` adds grouped row layers to Mapbox, styled with distinct colors for grouped, selected, and pass states.
5. **Row Selection**: `useMapRowSelection` handles clicks on grouped row polygons, updating `job-store.activeSelection` with `"blockId-rowId"` identifiers.
6. **Pass Creation**: Operator clicks "Create Pass" in ControlsWidget, which:
   - Validates active selection and field data
   - Calculates bounding box from selected row features
   - Creates a Pass object (GeoJSON Feature with Polygon geometry)
   - Adds pass to `job-store.passes` and clears selection
7. **Pass Management**: PassList displays passes with edit, reorder (move up/down), and delete actions. Editing a pass populates active selection with its rows.
8. **Job Save**: Clicking "Save Job" persists the job to localStorage with metadata (field_id, pass_count, row_count, acres) and resets the store.

### 14.4 Data Flow Diagram

```mermaid
flowchart TD
  A[User selects field] --> B[Dashboard renders JobCreationView]
  B --> C[Operator selects robot model]
  C --> D[Click Generate Groups]
  D --> E[createGroupedRowFeatures]
  E --> F[Group rows by proximity/spacing]
  F --> G[Calculate bounding box polygons]
  G --> H[Store in job-store.groupedGeometries]
  H --> I[useMapLayers renders grouped rows on map]
  I --> J[Operator clicks grouped row polygons]
  J --> K[useMapRowSelection updates activeSelection]
  K --> L[Operator clicks Create Pass]
  L --> M[calculateBoundingBox from selected rows]
  M --> N[Create Pass object]
  N --> O[Add to job-store.passes]
  O --> P[PassList displays passes]
  P --> Q{Edit/Reorder/Delete?}
  Q -->|Edit| R[Populate activeSelection with pass rows]
  Q -->|Reorder| S[Update pass order in store]
  Q -->|Delete| T[Remove pass from store]
  R --> L
  S --> P
  T --> P
  P --> U[Operator clicks Save Job]
  U --> V[job-store.saveJob]
  V --> W[Persist to localStorage]
  W --> X[Reset store and navigate to field view]
```

### 14.5 Key Invariants

- **Row Identifiers**: Rows are represented as `"blockId-rowId"` strings (e.g., `"1-42"`) throughout the job creation workflow. This format is consistent in `groupedGeometries.features[].properties.rows`, `activeSelection`, and `pass.properties.rows`.
- **Pass Geometry**: Passes are stored as GeoJSON Features with Polygon geometry. The polygon is a bounding box encompassing all selected rows, calculated via `calculateBoundingBox`.
- **Grouped Geometries**: The `groupedGeometries` FeatureCollection is cached in the job store after generation to avoid redundant computation. It is cleared when switching fields or changing robot models.
- **State Isolation**: Job creation state (robot model, selection, passes) is isolated in `job-store` and does not interfere with other dashboard features (layer visibility, field selection, etc.).

### 14.6 Future Backend Integration

Currently, jobs are persisted to `localStorage` with keys like `job-{fieldId}-{timestamp}`. Future backend integration will:

- Replace `localStorage` writes with API calls to a job creation endpoint
- Load existing jobs from the backend when entering JobCreationView
- Sync pass edits and deletions to the server
- Support job scheduling, assignment to robots, and status tracking

The current architecture (FeatureCollection-based passes, row identifier format, metadata structure) is designed to align with expected backend contracts, minimizing migration effort.

## 13. Cleanup & Migration Notes

- **March 2025**: Removed legacy sources service (`services/sources/**`) in favor of the consolidated fields API at `/api/v1/field-info`.
- Deleted deprecated HTTP helpers (`services/api/http.ts`, `lib/http.ts`) after standardizing on `@/lib/api-client`.
- Consolidated dashboard view registration into `pages/Dashboard/views/registry.ts`; widgets now reside under `pages/Dashboard/components`.
- Cleaned development-only logging from `pages/Dashboard/index.tsx` and `services/fields/fields.api.ts` to reduce console noise while retaining actionable warnings.

