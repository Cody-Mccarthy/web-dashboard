'use client';

import { useCallback } from 'react';
import { type MapViewProps } from './MapView.types';
import { useMapLayers } from './useMapLayers';

/**
 * Presentation layer for the dashboard map.
 *
 * - Delegates map lifecycle to `useMapView` and rendering of map sources/layers to `useMapLayers`.
 * - Renders a resilient error experience when Mapbox initialization fails so users get immediate
 *   feedback and recovery options (per Step 2 of `REDESIGN_PLAN.md`).
 * 
 * **Data Flow:**
 * MapView receives data via props from Dashboard, which orchestrates lazy loading:
 * - FieldSelector uses lightweight list (no zones) for fast initial display
 * - User selects field → Dashboard fetches details (zones) on-demand via `useFieldDetailsQuery()`
 * - Store updated with detailed field → Selectors derive props → MapView renders
 * 
 * MapView doesn't need to be aware of the lazy loading implementation - it's a presentation
 * component that receives all necessary data via props. The lazy loading is transparent to it,
 * maintaining clean separation of concerns.
 */
export default function MapView({
  containerRef,
  mapRef,
  className,
  bounds,
  rasterUrl,
  rasterMinZoom,
  rasterMaxZoom,
  error,
  onRetry
}: MapViewProps) {
  const handleRetry = useCallback(() => {
    if (onRetry) {
      onRetry();
      return;
    }

    // Soft page reload gives Mapbox a fresh attempt without requiring manual refresh.
    window.location.reload();
  }, [onRetry]);

  if (error) {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className="flex flex-col gap-4 rounded-soft border border-palette-border bg-palette-surface/80 p-6 text-palette-foreground shadow-sm"
      >
        <div className="flex items-start gap-3">
          <svg
            aria-hidden="true"
            className="h-6 w-6 text-palette-error"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 9v4" />
            <path d="M21 18H3l9-15 9 15Z" />
            <path d="M12 17h.01" />
          </svg>
          <div className="space-y-1">
            <p className="text-base font-medium text-palette-error">
              Map failed to load. Check your Mapbox token and WebGL support.
            </p>
            <p className="text-sm text-palette-muted">
              {error.message}
            </p>
            <p className="text-xs text-palette-muted">
              Troubleshooting tips: confirm `VITE_MAPBOX_TOKEN`, ensure network access to Mapbox, and
              verify hardware acceleration is enabled.
            </p>
          </div>
        </div>
        <div>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center rounded-soft bg-palette-primary px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-palette-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-palette-primary focus-visible:ring-offset-2"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  useMapLayers({
    mapRef,
    rasterUrl,
    rasterMinZoom,
    rasterMaxZoom,
    bounds
  });

  return <div ref={containerRef} className={className || ''} />;
}

