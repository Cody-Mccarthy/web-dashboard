/**
 * Map utilities and geometry calculations.
 * 
 * Pure utility functions for working with GeoJSON geometries and map operations.
 * These functions are framework-agnostic and can be used in any context.
 */

export * from './geometry'
export * from './job-geometry'

// Explicitly export generateConnectedPassGeometry for clarity
export { generateConnectedPassGeometry } from './job-geometry'

