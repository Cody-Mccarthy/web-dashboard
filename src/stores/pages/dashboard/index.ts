/**
 * Barrel export for all Dashboard page stores.
 * 
 * This provides a convenient single import point for dashboard-specific state.
 * 
 * As the Dashboard page grows, additional stores can be added for specific features:
 * - export * from './analytics-store' - For analytics widget state
 * - export * from './filters-store' - For filter panel state
 * - export * from './layers-store' - For layer management state
 */

export * from './dashboard-store'
export * from './map-store'
export * from './job-store'

