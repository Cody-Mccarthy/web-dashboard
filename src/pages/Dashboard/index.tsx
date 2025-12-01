import { Header } from '@/components/layout'
import MapView from '@/pages/Dashboard/components/MapView'
import { FieldSelector } from '@/pages/Dashboard/components/FieldSelector'
import { getView } from './views/registry'
import { type Source } from '@/types/domain/source'
import { config } from '@/services/api/config'
import { MapHeader, MapSidebar, MapMobileWidgets } from '@/pages/Dashboard/components/layout'
import {
  useDashboardStore,
  selectRasterUrl,
  selectBounds,
  selectRasterMinZoom,
  selectRasterMaxZoom,
  selectTreatmentBlocks,
  selectSelectedBlockId,
  selectCurrentView,
} from '@/stores/pages/dashboard'
import { useFieldListQuery, useFieldDetailsQuery } from '@/services/fields/fields.queries'
import { fieldsKeys } from '@/services/fields/fields.keys'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useEffect, useLayoutEffect } from 'react'
import { type MinimalSource } from '@/types/domain/source'
import { useMapView } from '@/pages/Dashboard/components/MapView/useMapView'
import { useMapBlockInteractions } from '@/hooks/useMapBlockInteractions'

const DEFAULT_CENTER: [number, number] = [-95.7, 39.0]
const DEFAULT_ZOOM = 4

/**
 * Dashboard component orchestrating lazy loading for field zones.
 * 
 * **Lazy Loading Pattern:**
 * - Uses `useFieldListQuery()` to fetch lightweight field list (IDs + info only, no zones) for initial display
 * - Uses `useFieldDetailsQuery()` to fetch full field details (zones + info) on-demand when a field is selected
 * - Stores lightweight selection in `selectedSource` and full data in `detailedField`
 * - MapView and other components use store selectors to access the most complete data available
 * 
 * **Performance Benefits:**
 * - Initial load: ~N+1 requests (vs ~2N+1 with zones)
 * - Network usage: ~150-750 KB for 15 fields (vs ~15-45 MB with zones)
 * - Zones fetched only when field is selected (~1-3 MB per selection)
 * - ~50-80% reduction in initial load time and network usage
 */
function Dashboard() {
  if (import.meta.env.DEV) {
    console.log('[Dashboard] Render:', {
      timestamp: new Date().toISOString()
    })
  }

  const selectedSource = useDashboardStore((state) => state.selectedSource)
  const moveSeq = useDashboardStore((state) => state.moveSeq)
  const initSeq = useDashboardStore((state) => state.initSeq)
  const setSelectedSource = useDashboardStore((state) => state.setSelectedSource)
  const clearSource = useDashboardStore((state) => state.clearSource)
  const retryMapInit = useDashboardStore((state) => state.retryMapInit)
  const setSelectedBlockId = useDashboardStore((state) => state.setSelectedBlockId)
  const currentView = useDashboardStore(selectCurrentView)
  const rasterUrl = useDashboardStore(selectRasterUrl)
  const bounds = useDashboardStore(selectBounds)
  const rasterMinZoom = useDashboardStore(selectRasterMinZoom)
  const rasterMaxZoom = useDashboardStore(selectRasterMaxZoom)
  const treatmentBlocks = useDashboardStore(selectTreatmentBlocks)
  const selectedBlockId = useDashboardStore(selectSelectedBlockId)

  if (import.meta.env.DEV) {
    console.log('[Dashboard] Render state:', {
      selectedSourceId: selectedSource?.id,
      currentView,
      boundsString: bounds?.join(','),
      moveSeq
    })
  }

  const isTestModeEnabled = Boolean(config.testFieldId)

  /**
   * Fetch lightweight field list (IDs + info only, no zones) for initial display.
   * This reduces initial load time by ~50-80% compared to fetching all zones upfront.
   */
  const {
    data: fieldList = [],
    isLoading: fieldsLoading,
    isError: fieldsErrorState,
    error: fieldsErrorDetail,
  } = useFieldListQuery()

  /**
   * Fetch full field details (zones + info) on-demand when a field is selected.
   * The query is automatically enabled/disabled based on selectedFieldId.
   */
  const selectedFieldId = selectedSource?.id ?? null
  const { 
    data: detailedField, 
    isLoading: detailsLoading, 
    isError: detailsErrorState,
    error: detailsErrorDetail,
    refetch: refetchDetails
  } = useFieldDetailsQuery(selectedFieldId, {
    enabled: !!selectedFieldId && !isTestModeEnabled,
  })
  
  const queryClient = useQueryClient()
  
  const handleRetryDetails = useCallback(() => {
    if (selectedFieldId) {
      queryClient.invalidateQueries({ queryKey: fieldsKeys.detail(selectedFieldId) })
      refetchDetails()
    }
  }, [selectedFieldId, queryClient, refetchDetails])

  /**
   * Update dashboard store when detailed field loads.
   * This ensures map rendering uses the most complete data available.
   */
  const setDetailedField = useDashboardStore((state) => state.setDetailedField)
  
  useEffect(() => {
    if (detailedField) {
      setDetailedField(detailedField)
    }
  }, [detailedField, setDetailedField])

  /**
   * Clear detailed field when selection changes.
   * This ensures we don't show stale data from a previously selected field.
   */
  useEffect(() => {
    if (!selectedSource) {
      setDetailedField(null)
    }
  }, [selectedSource, setDetailedField])

  /**
   * Handle source selection change.
   * Sets the lightweight field from the list initially. The detailed field (with zones)
   * will be loaded via `useFieldDetailsQuery` and stored in `detailedField`.
   */
  const handleSourceChange = useCallback(
    (source: Source | null) => {
      if (!source) {
        setSelectedSource(null)
        return
      }

      // Find the lightweight field from the list
      const lightweightField = fieldList.find((field) => field.id === source.id)
      setSelectedSource(lightweightField ?? source)
    },
    [fieldList, setSelectedSource],
  )

  /**
   * Test mode short-circuits the selector when `VITE_TEST_FIELD_ID` is provided.
   * The synthetic field ID enables map/tile validation even if the corresponding
   * field object is absent from the API payload. Downstream consumers must expect
   * `FieldView` to potentially lack backing `Field` data when running in this mode.
   */

  const testSource = useMemo<Source | null>(() => {
    if (!isTestModeEnabled) return null

    return {
      id: config.testFieldId ?? 'test-field',
      name: 'Test Field (Step 2)',
      bounds: [-96.0, 38.5, -95.4, 39.5],
      minzoom: 8,
      maxzoom: 20,
      pin: {
        longitude: -95.7,
        latitude: 39.0,
      },
    }
  }, [isTestModeEnabled])

  useEffect(() => {
    if (import.meta.env.DEV && isTestModeEnabled) {
      console.info('[Dashboard] Map test mode enabled via VITE_TEST_FIELD_ID. Field selector is bypassed.')
    }
  }, [isTestModeEnabled])

  const activeSource = isTestModeEnabled ? testSource : selectedSource

  const hasMatchingActiveField = useMemo(() => {
    if (!activeSource) return false
    return fieldList.some((field) => field.id === activeSource.id)
  }, [activeSource, fieldList])

  const overviewViewConfig = getView('overview')
  const fieldViewConfig = getView('field')
  const jobCreationViewConfig = getView('jobCreation')
  // Default to overview when test mode is active without a matching field record to avoid confusing FieldView.
  const viewConfig =
    activeSource && (!isTestModeEnabled || hasMatchingActiveField)
      ? currentView === 'jobCreation'
        ? jobCreationViewConfig
        : fieldViewConfig
      : overviewViewConfig
  const OverviewComponent = overviewViewConfig.component
  const FieldComponent = fieldViewConfig.component
  const JobCreationComponent = jobCreationViewConfig.component
  const shouldRenderView = fieldList.length > 0 || Boolean(activeSource)
  const isFieldView = viewConfig.id === 'field'
  const isJobCreationView = viewConfig.id === 'jobCreation'

  const validatedBounds = useMemo<[number, number, number, number] | undefined>(() => {
    const sourceBounds = isTestModeEnabled ? testSource?.bounds : bounds ?? undefined
    if (!sourceBounds) return undefined

    const hasFiniteNumbers = sourceBounds.every((value) => Number.isFinite(value))
    const hasPositiveArea = sourceBounds[0] < sourceBounds[2] && sourceBounds[1] < sourceBounds[3]

    if (!hasFiniteNumbers || !hasPositiveArea) {
      if (import.meta.env.DEV) {
        console.warn('[Dashboard] Ignoring invalid bounds', { sourceBounds, hasFiniteNumbers, hasPositiveArea })
      }
      return undefined
    }

    return sourceBounds
  }, [
    bounds ? bounds.join(',') : '',
    isTestModeEnabled,
    testSource?.bounds ? testSource.bounds.join(',') : ''
  ])

  const rasterUrlForMap = useMemo(() => {
    if (isTestModeEnabled && config.testFieldId) {
      return config.tileUrl.replace('{source_id}', config.testFieldId)
    }

    return rasterUrl
  }, [isTestModeEnabled, rasterUrl])

  useEffect(() => {
    if (import.meta.env.DEV && isTestModeEnabled && config.testFieldId) {
      console.info('[Dashboard] Using test-mode raster URL override', {
        testFieldId: config.testFieldId,
        rasterUrl: rasterUrlForMap,
      })
    }
  }, [isTestModeEnabled, rasterUrlForMap])

  useLayoutEffect(() => {
    const header = document.querySelector('header')
    if (!header) return

    const updateHeaderHeight = () => {
      const height = header.getBoundingClientRect().height
      document.documentElement.style.setProperty('--header-height', `${height}px`)
    }

    updateHeaderHeight() // Initial measurement
    const resizeObserver = new ResizeObserver(updateHeaderHeight)
    resizeObserver.observe(header)

    return () => {
      resizeObserver.disconnect()
    }
  }, [])

  const { containerRef, mapRef, error } = useMapView({
    accessToken: config.mapboxToken,
    center: activeSource ? undefined : DEFAULT_CENTER,
    zoom: activeSource ? undefined : DEFAULT_ZOOM,
    minZoom: 0,
    maxZoom: 24,
    bounds: validatedBounds,
    fly: true,
    moveSeq,
    initSeq,
    pin: activeSource?.pin,
  })

  const handleRetryMap = useCallback(() => {
    retryMapInit()
  }, [retryMapInit])

  // Handle block interactions: clicks, zooming, and highlighting
  // Disable in JobCreationView to prevent auto-zoom when selecting geometry groups
  useMapBlockInteractions(
    mapRef,
    selectedBlockId,
    {
      enabled: currentView !== 'jobCreation',
      treatmentBlocks,
      onBlockClick: (blockId) => {
        setSelectedBlockId(blockId)
      },
    }
  )

  return (
    <div className='h-screen bg-palette-bg text-palette-primary transition-colors duration-200 flex flex-col overflow-hidden'>
      <Header />

      <main className='pt-16 flex-1 flex flex-col overflow-hidden relative'>
        {/* MapHeader: Full-width on mobile, floating on desktop */}
        <MapHeader className='w-full md:w-auto md:max-w-md md:absolute md:top-20 md:left-4 z-30'>
          {activeSource && !isTestModeEnabled && (
            <button
              onClick={clearSource}
              className='shrink-0 px-2 py-1 text-xs font-medium bg-palette-button-bg border border-palette-border text-palette-primary hover:bg-palette-button-hover transition-colors duration-200 rounded-industrial flex items-center justify-center'
              aria-label='Clear source selection'
            >
              <span style={{ width: 0, overflow: 'hidden' }}>&#8203;</span>
              <svg
                className='w-3.5 h-3.5'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
                xmlns='http://www.w3.org/2000/svg'
              >
                <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M10 19l-7-7m0 0l7-7m-7 7h18' />
              </svg>
            </button>
          )}
          <FieldSelector
            selectedSource={activeSource}
            onSourceChange={isTestModeEnabled ? () => {} : handleSourceChange}
          />
          {!isTestModeEnabled && selectedFieldId && detailsLoading && (
            <div className='shrink-0 flex items-center gap-1.5 px-2 py-1 text-xs text-palette-secondary'>
              <svg className='animate-spin h-3 w-3' fill='none' viewBox='0 0 24 24'>
                <circle className='opacity-25' cx='12' cy='12' r='10' stroke='currentColor' strokeWidth='4' />
                <path className='opacity-75' fill='currentColor' d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z' />
              </svg>
              <span>Loading details...</span>
            </div>
          )}
          {!isTestModeEnabled && selectedFieldId && detailsErrorState && (
            <div className='shrink-0 flex items-center gap-1.5 px-2 py-1 text-xs bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 rounded-industrial'>
              <span>Failed to load details</span>
              <button
                onClick={handleRetryDetails}
                className='underline hover:no-underline font-medium'
                aria-label='Retry loading field details'
              >
                Retry
              </button>
            </div>
          )}
        </MapHeader>
        {isTestModeEnabled && (
          <p className='absolute top-32 md:top-32 left-4 z-20 text-xs text-palette-muted bg-palette-surface/90 backdrop-blur-sm px-2 py-1 rounded border border-palette-border/50 pointer-events-auto'>
            Test mode active: using `{config.testFieldId}` defined in `VITE_TEST_FIELD_ID`.
          </p>
        )}

        {fieldList.length === 0 && (
          <div className='absolute top-24 md:top-32 left-1/2 transform -translate-x-1/2 z-20 bg-palette-surface border border-palette-border rounded-industrial px-4 py-2 shadow-lg pointer-events-auto'>
            <p className='text-sm text-palette-secondary'>No fields available</p>
          </div>
        )}

        {/* MapView fills main container, sidebar overlays via fixed positioning */}
        <MapView
          containerRef={containerRef}
          mapRef={mapRef}
          className='flex-1 relative z-0'
          rasterUrl={rasterUrlForMap}
          bounds={validatedBounds}
          rasterMinZoom={rasterMinZoom}
          rasterMaxZoom={rasterMaxZoom}
          error={error}
          onRetry={handleRetryMap}
        />

        {/* MapSidebar: fixed overlay on desktop, hidden on mobile */}
        <MapSidebar>
          {!isTestModeEnabled && selectedFieldId && detailsErrorState && (
            <div className='col-span-2 p-3 bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 rounded-industrial text-sm'>
              <p className='font-medium mb-2'>Failed to load detailed zone data</p>
              <p className='text-xs mb-2'>{detailsErrorDetail?.message ?? 'An error occurred while loading field details.'}</p>
              <button
                onClick={handleRetryDetails}
                className='px-3 py-1.5 text-xs font-medium bg-red-200 dark:bg-red-800 hover:bg-red-300 dark:hover:bg-red-700 rounded-industrial transition-colors'
                aria-label='Retry loading field details'
              >
                Retry
              </button>
            </div>
          )}
          {shouldRenderView && (
            isJobCreationView && activeSource ? (
              <JobCreationComponent
                source={activeSource}
                fields={fieldList}
                isLoading={fieldsLoading}
                isError={fieldsErrorState}
                error={fieldsErrorDetail ?? null}
                mapRef={mapRef}
              />
            ) : isFieldView && activeSource ? (
              <FieldComponent
                source={activeSource}
                fields={fieldList}
                isLoading={fieldsLoading}
                isError={fieldsErrorState}
                error={fieldsErrorDetail ?? null}
              />
            ) : (
              <OverviewComponent
                fields={fieldList}
                isLoading={fieldsLoading}
                isError={fieldsErrorState}
                error={fieldsErrorDetail ?? null}
              />
            )
          )}
        </MapSidebar>

        {/* MapMobileWidgets: fixed bottom sheet (unchanged) */}
        <MapMobileWidgets>
          {shouldRenderView && (
            isJobCreationView && activeSource ? (
              <JobCreationComponent
                source={activeSource}
                fields={fieldList}
                isLoading={fieldsLoading}
                isError={fieldsErrorState}
                error={fieldsErrorDetail ?? null}
                mapRef={mapRef}
              />
            ) : isFieldView && activeSource ? (
              <FieldComponent
                source={activeSource}
                fields={fieldList}
                isLoading={fieldsLoading}
                isError={fieldsErrorState}
                error={fieldsErrorDetail ?? null}
              />
            ) : (
              <OverviewComponent
                fields={fieldList}
                isLoading={fieldsLoading}
                isError={fieldsErrorState}
                error={fieldsErrorDetail ?? null}
              />
            )
          )}
        </MapMobileWidgets>
      </main>
    </div>
  )
}

export default Dashboard

