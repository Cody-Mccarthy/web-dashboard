import { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import mapboxgl, { Map as MapboxMap } from 'mapbox-gl';
import { config } from '@/services/api/config';

type UseMapViewParams = {
  accessToken: string;
  style?: string;
  center?: [number, number];
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  bounds?: [number, number, number, number];
  fly?: boolean;
  moveSeq?: number;
  initSeq?: number;
  pin?: {
    longitude: number;
    latitude: number;
  };
};

type UseMapViewReturn = {
  containerRef: React.RefObject<HTMLDivElement>;
  mapRef: React.RefObject<MapboxMap>;
  error: Error | null;
};

const mapboxTokenPrefix = 'pk.';

const toInitializationError = (reason: unknown, fallbackMessage: string): Error => {
  if (reason instanceof Error) return reason;
  return new Error(fallbackMessage);
};

const isLikelyMapboxTokenIssue = (token?: string) =>
  !token || (typeof token === 'string' && !token.startsWith(mapboxTokenPrefix));

/**
 * Initializes and manages the Mapbox map instance for the dashboard.
 *
 * Responsibilities
 * - Create and destroy the Mapbox map and expose the container/map refs to the UI layer.
 * - Propagate initialization failures to the caller so MapView can render a recovery UI.
 * - Guard against invalid bounds and pin data to prevent camera loops.
 * - Provide extensive DEV-time logging to help diagnose integration issues.
 *
 * Error Handling
 * - Mapbox initialization is wrapped in a defensive try/catch to handle common setup failures
 *   (missing token, network errors, WebGL issues). When an error occurs, it is surfaced via the
 *   returned `error` object while keeping the rest of the dashboard functional.
 * - Access token updates reset the error state so retries can be attempted without a full reload.
 *
 * Usage
 * ```tsx
 * const { containerRef, mapRef, error } = useMapView({ accessToken, bounds, moveSeq, fly: true });
 *
 * if (error) {
 *   return <MapErrorPanel error={error} onRetry={handleRetry} />;
 * }
 *
 * return <MapView containerRef={containerRef} mapRef={mapRef} />;
 * ```
 *
 * See `REDESIGN_PLAN.md` Step 2 for the full integration checklist.
 */
function useMapView({
  accessToken,
  style,
  center,
  zoom,
  minZoom,
  maxZoom,
  bounds,
  fly,
  moveSeq,
  initSeq,
  pin
}: UseMapViewParams): UseMapViewReturn {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const mapOptions = useMemo(
    () => ({
      style: style || config.mapStyleUrl,
      center,
      zoom,
      minZoom,
      maxZoom
    }),
    [style, center, zoom, minZoom, maxZoom]
  );

  useEffect(() => {
    if (!accessToken) {
      setError(
        toInitializationError(
          null,
          'Mapbox access token is missing. Define VITE_MAPBOX_TOKEN to render the map.'
        )
      );
    } else if (isLikelyMapboxTokenIssue(accessToken)) {
      console.warn(
        '[useMapView] Mapbox token does not use the expected public (pk.) prefix. Initialization may fail.'
      );
    }
  }, [accessToken]);

  useEffect(() => {
    if (!containerRef.current) return;

    if (isLikelyMapboxTokenIssue(accessToken)) {
      const tokenError = toInitializationError(
        null,
        'Unable to initialize Mapbox without a valid public access token.'
      );
      setError(tokenError);
      return;
    }

    mapboxgl.accessToken = accessToken;

    try {
      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: mapOptions.style,
        center: mapOptions.center,
        zoom: mapOptions.zoom,
        minZoom: mapOptions.minZoom,
        maxZoom: mapOptions.maxZoom
      });

      mapRef.current = map;
      setError(null);

      if (import.meta.env.DEV) {
        console.log('[useMapView] Map initialized', {
          version: mapboxgl.version,
          styleUrl: mapOptions.style,
          minZoom: mapOptions.minZoom,
          maxZoom: mapOptions.maxZoom
        });
      }
    } catch (reason) {
      const initError = toInitializationError(
        reason,
        'Mapbox failed to initialize. Verify the access token, Mapbox availability, and WebGL support.'
      );
      setError(initError);

      if (import.meta.env.DEV) {
        console.error('[useMapView] Map initialization failed', initError);
      }
      return;
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial map creation should only rerun when core options change
  }, [accessToken, mapOptions.style, mapOptions.minZoom, mapOptions.maxZoom, initSeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    
    // Skip if both center and zoom are undefined (let bounds control the view)
    if (center === undefined && zoom === undefined) return;
    
    const safeCenter: [number, number] = [Number(center?.[0]) || 0, Number(center?.[1]) || 0];
    const safeZoom = Number(zoom) || 0;
    const move = () => {
      if (fly) map.flyTo({ center: safeCenter, zoom: safeZoom, speed: 1.2, curve: 1.42, essential: true });
      else map.jumpTo({ center: safeCenter, zoom: safeZoom });
    };
    if (map.isStyleLoaded()) move();
    else {
      const onLoad = () => {
        move();
        map.off('load', onLoad);
      };
      map.on('load', onLoad);
    }
  }, [center?.[0], center?.[1], zoom, fly, moveSeq]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (typeof minZoom === 'number') {
      map.setMinZoom(minZoom);
    }
    if (typeof maxZoom === 'number') {
      map.setMaxZoom(maxZoom);
    }
  }, [minZoom, maxZoom]);

  /**
   * Fits map to bounds with optional fly animation when provided.
   * When fly is true, uses smooth flyTo animation; when false, uses instant fitBounds.
   * Used for both selected field bounds and aggregate bounds (overview).
   * When no field is selected, aggregate bounds show all fields. When a field is selected, its bounds are used.
   * The padding and maxZoom ensure the view is appropriate for both single fields and multi-field overviews.
   * Triggered by moveSeq changes from selection/deselection actions.
   */
  const moveToBounds = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const mapInstance = map as MapboxMap;
    const ensuredBounds = bounds as [number, number, number, number] | undefined;

    if (!ensuredBounds) return;

    if (import.meta.env.DEV) {
      console.log('[useMapView] Executing moveToBounds:', {
        styleLoaded: mapInstance.isStyleLoaded(),
        bounds: ensuredBounds,
        fly
      });
    }

    if (fly) {
      const camera = mapInstance.cameraForBounds(
        [
          [ensuredBounds[0], ensuredBounds[1]],
          [ensuredBounds[2], ensuredBounds[3]]
        ],
        { padding: 40, maxZoom: 21 }
      );

      if (camera && camera.center && camera.zoom !== undefined) {
        mapInstance.flyTo({
          center: camera.center,
          zoom: camera.zoom,
          speed: 1.2,
          curve: 1.42,
          essential: true
        });
      } else {
        const centerX = (ensuredBounds[0] + ensuredBounds[2]) / 2;
        const centerY = (ensuredBounds[1] + ensuredBounds[3]) / 2;
        const width = ensuredBounds[2] - ensuredBounds[0];
        const height = ensuredBounds[3] - ensuredBounds[1];
        const zoom = Math.min(
          Math.floor(Math.log2(360 / Math.max(width, height))) + 1,
          21
        );

        mapInstance.flyTo({
          center: [centerX, centerY],
          zoom,
          speed: 1.2,
          curve: 1.42,
          essential: true
        });
      }
    } else {
      mapInstance.fitBounds(
        [
          [ensuredBounds[0], ensuredBounds[1]],
          [ensuredBounds[2], ensuredBounds[3]]
        ],
        { padding: 40, maxZoom: 21 }
      );
    }
  }, [fly, bounds ? bounds.join(',') : '']);

  useEffect(() => {
    const map = mapRef.current;
    const hasMap = Boolean(map);
    const hasBounds = Boolean(bounds);
    const boundsValid =
      Array.isArray(bounds) &&
      bounds.length === 4 &&
      bounds.every((value) => Number.isFinite(value));
    const boundsOrdered =
      boundsValid && bounds
        ? bounds[0] < bounds[2] && bounds[1] < bounds[3]
        : false;

    if (import.meta.env.DEV) {
      console.log('[useMapView] Bounds effect triggered:', {
        bounds,
        boundsString: bounds?.join(','),
        fly,
        moveSeq,
        timestamp: new Date().toISOString()
      });
    }

    if (!hasMap || !hasBounds) {
      if (import.meta.env.DEV) {
        console.log('[useMapView] Early return:', {
          hasMap,
          hasBounds,
          boundsValid,
          boundsOrdered
        });
      }
      return;
    }

    if (!boundsValid) {
      if (import.meta.env.DEV) {
        console.log('[useMapView] Early return:', {
          hasMap,
          hasBounds,
          boundsValid,
          boundsOrdered
        });
      }
      console.warn('[useMapView] Invalid bounds format:', { bounds });
      return;
    }

    if (!boundsOrdered && bounds) {
      if (import.meta.env.DEV) {
        console.log('[useMapView] Early return:', {
          hasMap,
          hasBounds,
          boundsValid,
          boundsOrdered
        });
      }
      console.warn('[useMapView] Invalid bounds ordering:', {
        west: bounds[0],
        south: bounds[1],
        east: bounds[2],
        north: bounds[3]
      });
      return;
    }

    const mapInstance = map as MapboxMap;

    if (mapInstance.isStyleLoaded()) {
      moveToBounds();
      return;
    }

    if (import.meta.env.DEV) {
      console.log('[useMapView] Waiting for style.load event');
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const onLoad = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (import.meta.env.DEV) {
        console.log('[useMapView] style.load event fired, moving to bounds');
      }
      moveToBounds();
      mapInstance.off('style.load', onLoad);
    };

    mapInstance.on('style.load', onLoad);

    timeoutId = setTimeout(() => {
      mapInstance.off('style.load', onLoad);
      if (import.meta.env.DEV) {
        console.log('[useMapView] style.load timeout reached, forcing moveToBounds');
      }
      moveToBounds();
    }, 500);

    return () => {
      mapInstance.off('style.load', onLoad);
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    };
  }, [
    bounds ? bounds.join(',') : '', // Serialize bounds to string to detect changes (array reference doesn't change when values update)
    fly,
    moveSeq, // moveSeq increments on selection changes to force re-execution even if bounds are the same
    moveToBounds
  ]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map || !import.meta.env.DEV) {
      return;
    }

    const events: Array<'load' | 'style.load' | 'styledata' | 'idle'> = [
      'load',
      'style.load',
      'styledata',
      'idle'
    ];

    const listeners = events.map((eventName) => {
      const handler = () => {
        console.log('[useMapView] Event:', eventName, 'at', new Date().toISOString());
      };
      map.on(eventName, handler);
      return { eventName, handler };
    });

    return () => {
      listeners.forEach(({ eventName, handler }) => {
        map.off(eventName, handler);
      });
    };
  }, [mapRef]);

  const moveToPin = useCallback(() => {
    const map = mapRef.current;
    if (!map || !pin) return;

    const center: [number, number] = [pin.longitude, pin.latitude];
    const fallbackZoom = 16;

    if (import.meta.env.DEV) {
      console.log('[useMapView] moveToPin called with fly:', Boolean(fly));
      console.log('[useMapView] Pin center and zoom:', { center, zoom: fallbackZoom });
    }

    if (fly) {
      map.flyTo({
        center,
        zoom: fallbackZoom,
        speed: 1.2,
        curve: 1.42,
        essential: true
      });
    } else {
      map.jumpTo({ center, zoom: fallbackZoom });
    }
  }, [fly, pin ? `${pin.longitude.toFixed(6)},${pin.latitude.toFixed(6)}` : '']);

  useEffect(() => {
    const map = mapRef.current;
    const boundsValid =
      Array.isArray(bounds) &&
      bounds.length === 4 &&
      bounds.every((value) => Number.isFinite(value));

    if (!pin || !Number.isFinite(pin.longitude) || !Number.isFinite(pin.latitude) || boundsValid) {
      return;
    }

    if (import.meta.env.DEV) {
      console.group('[useMapView] Pin fallback effect triggered');
      console.log('Effect dependencies:', {
        pin,
        pinSerialized: pin ? `${pin.longitude.toFixed(6)},${pin.latitude.toFixed(6)}` : '',
        hasBounds: Boolean(bounds),
        fly,
        moveSeq,
        timestamp: new Date().toISOString()
      });
      console.log('Map ready:', Boolean(map), 'Style loaded:', map?.isStyleLoaded());
    }

    if (!map) {
      if (import.meta.env.DEV) {
        console.log('Early return:', { hasMap: Boolean(map) });
        console.groupEnd();
      }
      return;
    }

    if (import.meta.env.DEV) {
      console.log('moveToPin executed, checking style loading');
    }

    if (map.isStyleLoaded()) {
      if (import.meta.env.DEV) {
        console.log('Style loaded, executing moveToPin immediately');
        console.groupEnd();
      }
      moveToPin();
      return;
    }

    if (import.meta.env.DEV) {
      console.log('Style not loaded, waiting for style.load event');
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const onLoad = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (import.meta.env.DEV) {
        console.log('style.load event fired, executing moveToPin');
      }
      moveToPin();
      map.off('style.load', onLoad);
    };

    map.on('style.load', onLoad);

    timeoutId = setTimeout(() => {
      map.off('style.load', onLoad);
      if (import.meta.env.DEV) {
        console.log('style.load timeout reached, forcing moveToPin');
      }
      moveToPin();
      timeoutId = null;
    }, 500);

    const cleanup = () => {
      map.off('style.load', onLoad);
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (import.meta.env.DEV) {
        console.log('Pin fallback cleanup executed');
      }
    };

    if (import.meta.env.DEV) {
      console.groupEnd();
    }

    return cleanup;
  }, [
    pin ? `${pin.longitude.toFixed(6)},${pin.latitude.toFixed(6)}` : '',
    bounds ? bounds.join(',') : '',
    fly,
    moveSeq,
    moveToPin
  ]);

  return { containerRef, mapRef, error };
}

export { useMapView };

