/**
 * Barrel export for all page stores.
 * 
 * Page stores manage state specific to individual pages/routes, keeping page state
 * isolated and preventing unnecessary coupling between different parts of the application.
 * 
 * As new pages are added to the application, their store directories should be created
 * here and re-exported:
 * - export * from './settings' - For Settings page stores
 * - export * from './analytics' - For Analytics page stores
 * - export * from './admin' - For Admin page stores
 */

export * from './dashboard'

