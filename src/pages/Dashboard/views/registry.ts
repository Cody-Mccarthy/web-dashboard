import { OverviewView } from './OverviewView'
import { FieldView } from './FieldView'
import { JobCreationView } from './JobCreationView'

import { type ViewRegistryMap } from '@/types/ui/view'

/**
 * View Registry
 *
 * Central registry for all dashboard views. Views are registered here
 * and retrieved via the `getView()` function.
 *
 * Use `getView()` to safely access view configurations and components.
 */

export const viewRegistry: ViewRegistryMap = {
  overview: {
    id: 'overview',
    component: OverviewView,
    displayName: 'Overview',
    description: 'Aggregate field statistics and navigation',
  },
  field: {
    id: 'field',
    component: FieldView,
    displayName: 'Field Details',
    description: 'Detailed field information and geometry visualization',
  },
  jobCreation: {
    id: 'jobCreation',
    component: JobCreationView,
    displayName: 'Job Creation',
    description: 'Compose robot passes and save a job configuration for the selected field',
  },
}

/**
 * Retrieves a view configuration by ID.
 * 
 * @param id - The view ID to retrieve
 * @returns The view configuration, or undefined if not found
 * 
 * @example
 * ```typescript
 * const overviewConfig = getView('overview')
 * const Overview = overviewConfig?.component
 *
 * const fieldConfig = getView<{ source: Source }>('field')
 * const Field = fieldConfig?.component
 * ```
 */
export function getView<K extends keyof ViewRegistryMap>(id: K): ViewRegistryMap[K] {
  return viewRegistry[id]
}

