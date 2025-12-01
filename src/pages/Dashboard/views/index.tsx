/**
 * Dashboard Views Module
 * 
 * This module provides access to all dashboard views and widgets.
 * Views are registered in the registry and can be retrieved via `getView()`.
 * 
 * @example
 * ```typescript
 * import { getView } from '@/pages/Dashboard/views'
 * const RowGeometriesWidgetConfig = getView('rowGeometries')
 * const RowGeometriesWidget = RowGeometriesWidgetConfig?.component
 * ```
 */

export * from './registry'



