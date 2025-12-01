/**
 * Views Module
 * 
 * Public API for dashboard views. Views are registered in the registry
 * and retrieved via the `getView()` function, but can also be imported directly.
 * 
 * @example
 * ```typescript
 * import { getView, OverviewView, FieldView } from '@/pages/Dashboard/views'
 * const overviewConfig = getView('overview')
 * const Overview = overviewConfig?.component ?? OverviewView
 * ```
 */

export { OverviewView } from './OverviewView'
export { FieldView } from './FieldView'
export * from './registry'



