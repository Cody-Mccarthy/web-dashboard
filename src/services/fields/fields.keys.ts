/**
 * Query key factory for fields-related queries.
 * 
 * Provides type-safe, hierarchical cache keys that enable precise cache
 * invalidation and management following TanStack Query best practices.
 * 
 * @example
 * ```typescript
 * // Invalidate all fields queries:
 * queryClient.invalidateQueries({ queryKey: fieldsKeys.all() })
 * 
 * // Invalidate just the list:
 * queryClient.invalidateQueries({ queryKey: fieldsKeys.list() })
 * 
 * // Invalidate a specific field's details:
 * queryClient.invalidateQueries({ queryKey: fieldsKeys.detail('field-123') })
 * ```
 */
export const fieldsKeys = {
  /**
   * Base key for all fields-related queries.
   * Used for invalidating all fields queries at once.
   */
  all: () => ['fields'] as const,

  /**
   * Key for list queries (as opposed to detail queries).
   * Currently only one list query exists, but this pattern scales.
   */
  lists: () => [...fieldsKeys.all(), 'list'] as const,

  /**
   * Key for the main fields list query.
   * Used by `useFieldListQuery()` for lightweight field list display.
   */
  list: () => [...fieldsKeys.lists()] as const,

  /**
   * Key for the full fields list query (with zones).
   * Used by `useFieldsQuery()` for full field data with zones.
   * This is separate from `list()` to avoid cache collisions with the lightweight list.
   */
  fullList: () => [...fieldsKeys.lists(), 'full'] as const,

  /**
   * Key for detail queries (as opposed to list queries).
   * Used for grouping all detail queries together.
   */
  details: () => [...fieldsKeys.all(), 'detail'] as const,

  /**
   * Key for a specific field's detail query.
   * Used by `useFieldDetailsQuery()` for on-demand field details loading.
   * 
   * @param id - The field ID
   * @returns Cache key for the specific field's details
   * 
   * @example
   * ```typescript
   * // Invalidate a specific field's details:
   * queryClient.invalidateQueries({ queryKey: fieldsKeys.detail('field-123') })
   * ```
   */
  detail: (id: string) => [...fieldsKeys.details(), id] as const,
} as const

