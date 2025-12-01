import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { fetchFields, fetchFieldList, fetchFieldDetails } from './fields.api'
import { fieldsKeys } from './fields.keys'
import { type Field } from '@/types/domain/field'
import { type MinimalSource } from '@/types/domain/source'

/**
 * Hook for fetching lightweight field list (IDs + info only, no zones) using TanStack Query.
 * 
 * This is the preferred hook for initial field list display in FieldSelector. It fetches only
 * essential metadata (id, name, active, size) without heavy zone GeoJSON data, reducing
 * initial load time by ~50-80% depending on field count.
 * 
 * **Lazy Loading Pattern:**
 * Use this hook for the field selector dropdown. When a field is selected, use
 * `useFieldDetailsQuery(fieldId)` to load the full field data with zones on-demand.
 * 
 * **Performance:**
 * - Fetches field IDs + info only (no zones)
 * - Network usage: ~10-50 KB per field (vs ~1-3 MB with zones)
 * - For 15 fields: ~16 requests, ~150-750 KB transferred (vs ~30 requests, ~15-45 MB)
 * 
 * Provides automatic caching, background refetching, error handling, and loading states.
 * The query uses a 5 minute staleTime (fields don't change frequently).
 * 
 * @returns TanStack Query result with MinimalSource[] data, loading states, and error handling
 * 
 * @example
 * ```typescript
 * // Usage in FieldSelector:
 * const { data: fieldList = [], isLoading, error } = useFieldListQuery()
 * 
 * if (isLoading) return <div>Loading fields...</div>
 * if (error) return <div>Error: {error.message}</div>
 * 
 * return <FieldDropdown fields={fieldList} />
 * ```
 * 
 * **Return Value Properties:**
 * - `data: MinimalSource[] | undefined` - The lightweight fields array (id, name, active, size)
 * - `isLoading: boolean` - True during initial fetch
 * - `isError: boolean` - True if query failed
 * - `error: Error | null` - Error object if query failed
 * - `refetch: () => void` - Manual refetch function
 * - Plus other TanStack Query utilities (isFetching, isSuccess, etc.)
 */
export function useFieldListQuery(): UseQueryResult<MinimalSource[], Error> {
  return useQuery<MinimalSource[], Error>({
    queryKey: fieldsKeys.list(),
    queryFn: ({ signal }) => fetchFieldList(signal),
    staleTime: 5 * 60 * 1000, // 5 minutes (fields don't change frequently)
    // Inherits from global config:
    // - gcTime: 10 minutes
    // - retry: 1
  })
}

/**
 * Hook for fetching full field details (zones + info) for a single field on-demand using TanStack Query.
 * 
 * This hook fetches the heavy GeoJSON zones data only when a field is selected, enabling lazy loading.
 * It should be used after a field is selected to load zones data. The lightweight field list should
 * be loaded first via `useFieldListQuery()` for initial display.
 * 
 * **Lazy Loading Pattern:**
 * Use this hook when a field is selected to load zones data. The query is automatically enabled/disabled
 * based on the `fieldId` and `enabled` option, preventing unnecessary requests.
 * 
 * **Performance:**
 * - Fetches zones + info for a single field
 * - Network usage: ~1-3 MB per field (zones are large GeoJSON)
 * - TanStack Query will dedupe requests if the same field is selected multiple times
 * 
 * Provides automatic caching, background refetching, error handling, and loading states.
 * The query uses a 10 minute staleTime (longer than list since zones change less frequently).
 * 
 * @param fieldId - The field ID to fetch details for (null to disable the query)
 * @param options - Optional query options
 * @param options.enabled - Whether the query should run (defaults to `!!fieldId`)
 * @returns TanStack Query result with Field | undefined data, loading states, and error handling
 * 
 * @example
 * ```typescript
 * // Usage in Dashboard:
 * const selectedFieldId = selectedSource?.id ?? null
 * const { data: detailedField, isLoading } = useFieldDetailsQuery(selectedFieldId, {
 *   enabled: !!selectedFieldId && !isTestModeEnabled
 * })
 * 
 * useEffect(() => {
 *   if (detailedField) {
 *     setDetailedField(detailedField)
 *   }
 * }, [detailedField, setDetailedField])
 * ```
 * 
 * **Return Value Properties:**
 * - `data: Field | undefined` - The full field data with zones (undefined when disabled or fieldId is null)
 * - `isLoading: boolean` - True during initial fetch
 * - `isError: boolean` - True if query failed
 * - `error: Error | null` - Error object if query failed
 * - `refetch: () => void` - Manual refetch function
 * - Plus other TanStack Query utilities (isFetching, isSuccess, etc.)
 */
export function useFieldDetailsQuery(
  fieldId: string | null,
  options?: { enabled?: boolean }
): UseQueryResult<Field | undefined, Error> {
  const enabled = options?.enabled ?? !!fieldId
  
  return useQuery<Field | undefined, Error>({
    queryKey: fieldId ? fieldsKeys.detail(fieldId) : ['fields', 'detail', 'disabled'],
    queryFn: ({ signal }) => {
      if (!fieldId) {
        return Promise.resolve(undefined)
      }
      return fetchFieldDetails(fieldId, signal)
    },
    enabled: enabled && !!fieldId,
    staleTime: 10 * 60 * 1000, // 10 minutes (longer than list since zones change less frequently)
    // Inherits from global config:
    // - gcTime: 10 minutes
    // - retry: 1
  })
}

/**
 * Hook for fetching fields list using TanStack Query.
 * 
 * ⚠️ **Deprecation Note:** Consider using `useFieldListQuery()` + `useFieldDetailsQuery()` for better performance via lazy loading.
 * This hook remains for backward compatibility and components needing full data upfront.
 * 
 * Provides automatic caching, background refetching, error handling, and loading states.
 * The query inherits global configuration from the query client (5 minute staleTime,
 * 10 minute gcTime, 1 retry).
 * 
 * **Granular API Approach:**
 * This hook uses the refactored granular API approach, fetching field IDs first, then parallel fetching zones and info for each field.
 * Fields with missing zones are automatically skipped. Fields with missing info use an empty object.
 * 
 * The hook interface remains unchanged despite the underlying API refactoring - consumers of this hook
 * do not need to be aware of the granular endpoint structure. The refactoring is transparent to components
 * that use this hook.
 * 
 * @returns TanStack Query result with Field[] data, loading states, and error handling
 * 
 * @example
 * ```typescript
 * const { data: fields = [], isLoading, error } = useFieldsQuery()
 * 
 * if (isLoading) return <div>Loading...</div>
 * if (error) return <div>Error: {error.message}</div>
 * 
 * return <FieldList fields={fields} />
 * ```
 * 
 * **Return Value Properties:**
 * - `data: Field[] | undefined` - The normalized fields array
 * - `isLoading: boolean` - True during initial fetch
 * - `isError: boolean` - True if query failed
 * - `error: Error | null` - Error object if query failed
 * - `refetch: () => void` - Manual refetch function
 * - Plus other TanStack Query utilities (isFetching, isSuccess, etc.)
 */
export function useFieldsQuery(): UseQueryResult<Field[], Error> {
  return useQuery<Field[], Error>({
    queryKey: fieldsKeys.fullList(),
    queryFn: ({ signal }) => fetchFields(signal),
    // Inherits from global config:
    // - staleTime: 5 minutes (fields don't change frequently)
    // - gcTime: 10 minutes
    // - retry: 1
  })
}


