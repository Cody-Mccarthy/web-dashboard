import type { RefObject } from 'react';
import mapboxgl from 'mapbox-gl';

/**
 * Props for the map view component. The map container and Mapbox instance refs are supplied by
 * {@link useMapView} in the parent (Dashboard) component so the page controls map lifecycle
 * while this component focuses on rendering raster tiles.
 *
 * Usage:
 * ```tsx
 * const { containerRef, mapRef, error } = useMapView({ accessToken, center, zoom, ... });
 *
 * return (
 *   <MapView
 *     containerRef={containerRef}
 *     mapRef={mapRef}
 *     error={error}
 *     bounds={bounds}
 *     rasterUrl={rasterUrl}
 *   />
 * );
 * ```
 *
 * When `error` is provided the component renders a recovery UI instead of the map, allowing the
 * dashboard to offer retry actions or troubleshooting guidance. See Step 2 in `REDESIGN_PLAN.md`
 * for the recommended error handling pattern.
 */

export type MapViewProps = {
  /**
   * Ref to the map container div created by `useMapView`.
   */
  containerRef: RefObject<HTMLDivElement>;
  /**
   * Ref to the Mapbox map instance created by `useMapView`.
   */
  mapRef: RefObject<mapboxgl.Map>;
  /**
   * Optional error returned by `useMapView` when Mapbox fails to initialize.
   * When provided the MapView should render a user-facing error message instead of the map.
   */
  error?: Error | null;
  className?: string;
  bounds?: [number, number, number, number];
  rasterUrl?: string;
  rasterMinZoom?: number;
  rasterMaxZoom?: number;
  /**
   * Optional retry handler invoked when the user clicks the retry button in the error panel.
   * When omitted the component falls back to reloading the page.
   */
  onRetry?: () => void;
};

