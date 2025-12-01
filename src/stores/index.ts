/**
 * Main entry point for all Zustand stores.
 * 
 * This barrel export provides convenient access to all stores in the application.
 * 
 * Store Organization:
 * - Global stores (theme, user, etc.) are in `./global`
 * - Page-specific stores are in `./pages/{pageName}`
 * 
 * Recommended Import Pattern:
 * ```typescript
 * // Prefer subdirectory imports for clarity:
 * import { useThemeStore } from '@/stores/global'
 * import { useDashboardStore } from '@/stores/pages/dashboard'
 * 
 * // Alternative: Main barrel import (convenient for multiple stores):
 * import { useThemeStore, useDashboardStore, useMapStore } from '@/stores'
 * 
 * // Direct file import (most explicit, useful for avoiding circular dependencies):
 * import { useThemeStore } from '@/stores/global/theme-store'
 * ```
 * 
 * Developers should prefer subdirectory imports as they provide a good balance of:
 * - Clarity: Immediately clear whether a store is global or page-specific
 * - Convenience: Shorter than direct file imports
 * - Maintainability: Easy to locate store files
 * - Performance: Tree-shaking works well with this pattern
 */

export * from './global'
export * from './pages'

