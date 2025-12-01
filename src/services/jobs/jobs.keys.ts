import type { JobFilters } from '@/types/api/jobs'

/**
 * Query key factory for jobs-related queries.
 * 
 * Provides type-safe, hierarchical cache keys that enable precise cache
 * invalidation and management following TanStack Query best practices.
 * 
 * @example
 * ```typescript
 * // Invalidate all job queries:
 * queryClient.invalidateQueries({ queryKey: jobsKeys.all() })
 * 
 * // Invalidate just the list:
 * queryClient.invalidateQueries({ queryKey: jobsKeys.lists() })
 * 
 * // Invalidate a specific job:
 * queryClient.invalidateQueries({ queryKey: jobsKeys.detail('job-123') })
 * 
 * // Invalidate field summary:
 * queryClient.invalidateQueries({ queryKey: jobsKeys.fieldSummary('field-456') })
 * ```
 */
export const jobsKeys = {
  /**
   * Base key for all jobs-related queries.
   * Used for invalidating all job queries at once.
   */
  all: () => ['jobs'] as const,

  /**
   * Key for list queries (as opposed to detail queries).
   * Used for invalidating all list-related queries.
   */
  lists: () => [...jobsKeys.all(), 'list'] as const,

  /**
   * Key for filtered job list queries.
   * Includes optional filters in the key for cache differentiation.
   * 
   * @param filters - Optional filters for the job list query
   * @returns Cache key for the filtered list query
   */
  list: (filters?: JobFilters) => [...jobsKeys.lists(), filters] as const,

  /**
   * Key for detail queries (as opposed to list queries).
   * Used for invalidating all detail-related queries.
   */
  details: () => [...jobsKeys.all(), 'detail'] as const,

  /**
   * Key for a specific job detail query.
   * 
   * @param jobId - The job identifier (job_id string)
   * @returns Cache key for the specific job detail query
   */
  detail: (jobId: string) => [...jobsKeys.details(), jobId] as const,

  /**
   * Key for summary queries.
   * Used for invalidating all summary-related queries.
   */
  summaries: () => [...jobsKeys.all(), 'summary'] as const,

  /**
   * Key for field-specific job summary query.
   * 
   * @param fieldId - The field identifier
   * @returns Cache key for the field-specific summary query
   */
  fieldSummary: (fieldId: string) => [...jobsKeys.summaries(), 'field', fieldId] as const,
} as const


