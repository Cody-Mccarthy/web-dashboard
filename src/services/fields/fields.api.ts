import { get } from '@/lib/api-client'
import { config } from '@/services/api/config'
import { type Field } from '@/types/domain/field'
import { type MinimalSource } from '@/types/domain/source'
import {
  type FieldsApiResponse,
  type FieldData,
  type TreatmentBlock,
  type FieldMetadata,
  type GeoFeatureCollectionWithGeneralGeometry,
  type FieldIdsResponse,
  type FieldZones,
  type FieldInfoData,
} from '@/types/api/fields'

/**
 * Fetches the list of field IDs from the backend.
 * Returns an array of field ID strings.
 * 
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to an array of field ID strings (empty array for 204/empty-body cases)
 * @throws Error for network errors, abort errors, or other failures
 * 
 * @example
 * ```typescript
 * const fieldIds = await fetchFieldIds(signal)
 * // Returns: ["field-1", "field-2", "field-3"]
 * ```
 */
export async function fetchFieldIds(signal?: AbortSignal): Promise<string[]> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/field-info/ids`
  
  const data = await get<FieldIdsResponse>(url, { signal })
  
  // Handle 204/empty-body responses by returning empty array
  if (!data || !data.field_ids || !Array.isArray(data.field_ids)) {
    return []
  }
  
  return data.field_ids
}

/**
 * Fetches zones data for a specific field.
 * Returns the FieldZones object containing field_metadata and zones data.
 * 
 * @param fieldId - The field ID to fetch zones for
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to FieldZones object
 * @throws Error if the fetch fails
 * 
 * @example
 * ```typescript
 * const zones = await fetchFieldZones("field-1", signal)
 * // Returns: { field_metadata: {...}, zones: {...} }
 * ```
 */
export async function fetchFieldZones(fieldId: string, signal?: AbortSignal): Promise<FieldZones> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/field-info/field/${encodeURIComponent(fieldId)}/zones`
  
  return await get<FieldZones>(url, { signal })
}

/**
 * Fetches field info for a specific field.
 * Returns the FieldInfoData object containing field metadata.
 * 
 * @param fieldId - The field ID to fetch info for
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to FieldInfoData object
 * @throws Error if the fetch fails
 * 
 * @example
 * ```typescript
 * const info = await fetchFieldInfo("field-1", signal)
 * // Returns: { version: 1, company: "...", field_name: "...", ... }
 * ```
 */
export async function fetchFieldInfo(fieldId: string, signal?: AbortSignal): Promise<FieldInfoData> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/field-info/field/${encodeURIComponent(fieldId)}/info`
  
  return await get<FieldInfoData>(url, { signal })
}

/**
 * Normalizes a single FieldData object into a Field domain model.
 * 
 * This helper function extracts the normalization logic from `fetchFields()` to enable
 * reuse in `fetchFieldDetails()` for on-demand field loading.
 * 
 * The normalization process:
 * - Extracts core properties: id (from field_id), name (from field_info.field_name)
 * - Processes geographic data: converts GeoPoint to simplified pin format and calculates bounds
 * - Extracts acres: from `field_metadata.field_acres`
 * - Derives bounds: from `field_metadata.bounding_box` polygon coordinates, with pin-based fallback if bounding_box is invalid
 * - Falls back to pin-based bounds: if bounding_box is invalid (NaN, Infinity, or min > max), creates approximate bounds from pin coordinates with delta based on field acreage
 * - Extracts treatment blocks: from `zones.treatment_blocks`
 * - Extracts field metadata: from `zones.field_metadata`
 * - Extracts optional metadata: active, size, fieldInfo
 * - Returns null for invalid entries with missing required fields
 * 
 * @param fieldData - The FieldData object to normalize
 * @returns Normalized Field object, or null if the field data is invalid
 */
function normalizeFieldData(fieldData: FieldData & { field_info?: FieldInfoData }): Field | null {
  // Extract core properties
  const id = fieldData.field_id
  let name = fieldData.field_info?.field_name

  // Validate required fields
  if (!id || typeof id !== 'string' || id.trim().length === 0) {
    return null
  }

  // Normalize name: use trimmed id as fallback if name is missing or empty
  const trimmedId = id.trim()
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    name = trimmedId
  }

  // Process geographic data
  let pin: { longitude: number; latitude: number } | undefined
  let bounds: [number, number, number, number] | undefined
  let boundsSource: 'bounding_box' | 'pin_fallback' | 'none' = 'none'

  // Extract pin independently from bounds logic - set pin whenever coordinates are valid
  if (fieldData.pin && fieldData.pin !== null && fieldData.pin.coordinates) {
    // Validate pin coordinates before destructuring
    const coordinates = fieldData.pin.coordinates
    if (Array.isArray(coordinates) && coordinates.length === 2) {
      const longitude = Number(coordinates[0])
      const latitude = Number(coordinates[1])

      // Set pin if both values are finite numbers
      if (isFinite(longitude) && isFinite(latitude)) {
        pin = { longitude, latitude }
      }
    }
  }

  // Extract acres from field_metadata.field_acres
  let size: number | undefined
  if (fieldData.zones?.field_metadata?.field_acres !== undefined) {
    const fieldAcres = Number(fieldData.zones.field_metadata.field_acres)
    if (isFinite(fieldAcres)) {
      size = fieldAcres
    }
  }

  // Extract bounds from field_metadata.bounding_box polygon coordinates
  if (fieldData.zones?.field_metadata?.bounding_box?.coordinates) {
    // Extract bounding box polygon coordinates
    // The bounding_box is a GeoPolygon with coordinates as number[][][]
    const polygonCoordinates = fieldData.zones.field_metadata.bounding_box.coordinates
    
    // Validate polygon coordinates structure
    if (Array.isArray(polygonCoordinates) && polygonCoordinates.length > 0) {
      // Get the first ring (exterior ring) of the polygon
      const exteriorRing = polygonCoordinates[0]
      
      if (Array.isArray(exteriorRing) && exteriorRing.length > 0) {
        // Calculate bounds by finding min/max longitude and latitude across all coordinate pairs
        let minLon = Infinity
        let maxLon = -Infinity
        let minLat = Infinity
        let maxLat = -Infinity
        
        for (const coord of exteriorRing) {
          if (Array.isArray(coord) && coord.length >= 2) {
            const lon = Number(coord[0])
            const lat = Number(coord[1])
            
            if (isFinite(lon) && isFinite(lat)) {
              minLon = Math.min(minLon, lon)
              maxLon = Math.max(maxLon, lon)
              minLat = Math.min(minLat, lat)
              maxLat = Math.max(maxLat, lat)
            }
          }
        }
        
        // Validate that we have valid bounds
        if (isFinite(minLon) && isFinite(maxLon) && isFinite(minLat) && isFinite(maxLat)) {
          bounds = [minLon, minLat, maxLon, maxLat] as [number, number, number, number]
          boundsSource = 'bounding_box'
        }
      }
    }
  }
  // Validate bounds integrity and fall back to pin-based bounds when necessary
  let boundsValid = false
  if (bounds !== undefined) {
    boundsValid =
      bounds.every((value) => isFinite(value)) &&
      bounds[0] <= bounds[2] &&
      bounds[1] <= bounds[3]
  }

  // If pin is still undefined but bounds are valid, compute pin from bounds center
  if (!pin && boundsValid && bounds !== undefined) {
    const centerLon = (bounds[0] + bounds[2]) / 2
    const centerLat = (bounds[1] + bounds[3]) / 2
    if (isFinite(centerLon) && isFinite(centerLat)) {
      pin = { longitude: centerLon, latitude: centerLat }
    }
  }

  if (!boundsValid && pin) {
    const delta = size !== undefined && size > 0 ? Math.sqrt(size) * 0.001 : 0.01
    const fallbackBounds: [number, number, number, number] = [
      pin.longitude - delta,
      pin.latitude - delta,
      pin.longitude + delta,
      pin.latitude + delta,
    ]

    const fallbackValid =
      fallbackBounds.every((value) => isFinite(value)) &&
      fallbackBounds[0] <= fallbackBounds[2] &&
      fallbackBounds[1] <= fallbackBounds[3]

    if (fallbackValid) {
      bounds = fallbackBounds
      boundsValid = true
      boundsSource = 'pin_fallback'
      if (import.meta.env.DEV) {
        console.warn(`Using pin fallback for field ${id} bounds (bounding_box invalid or missing)`)
      }
    } else if (import.meta.env.DEV) {
      console.warn(`[fields.api] Pin fallback produced invalid bounds for field ${id}`)
    }
  }

  if (!boundsValid) {
    if (import.meta.env.DEV) {
      console.warn('[fields.api] Invalid bounds for field:', {
        fieldId: id,
        bounds,
        boundingBox: fieldData.zones?.field_metadata?.bounding_box,
        pin: fieldData.pin,
      })
    }
    bounds = undefined
  }

  // Log debug info for missing/invalid bounds when fallback was not possible
  if (bounds === undefined && import.meta.env.DEV) {
    console.debug('[fields.api] Missing or invalid bounding_box and no pin available for field', id)
  }

  // Extract optional metadata
  const active = fieldData.field_info?.active
  const fieldInfo = fieldData.field_info

  // Extract treatment blocks from zones.treatment_blocks
  let treatmentBlocks: TreatmentBlock[] | undefined
  if (fieldData.zones?.zones?.treatment_blocks !== undefined) {
    // Validate that treatment_blocks is an array before assigning
    if (Array.isArray(fieldData.zones.zones.treatment_blocks)) {
      treatmentBlocks = fieldData.zones.zones.treatment_blocks
    }
  }

  // Extract field metadata from zones.field_metadata
  let fieldMetadata: FieldMetadata | undefined
  if (fieldData.zones?.field_metadata !== undefined) {
    fieldMetadata = fieldData.zones.field_metadata
  }

  let zones: Record<string, GeoFeatureCollectionWithGeneralGeometry> | undefined
  if (fieldData.zones?.zones && typeof fieldData.zones.zones === 'object') {
    for (const [key, value] of Object.entries(fieldData.zones.zones)) {
      if (key === 'treatment_blocks') {
        continue
      }

      const isFeatureCollection =
        value !== null &&
        typeof value === 'object' &&
        (value as GeoFeatureCollectionWithGeneralGeometry).type === 'FeatureCollection' &&
        Array.isArray((value as GeoFeatureCollectionWithGeneralGeometry).features)

      if (isFeatureCollection) {
        if (!zones) {
          zones = {}
        }

        zones[key] = value as GeoFeatureCollectionWithGeneralGeometry
      }
    }
  }

  // Enforce contract: both treatmentBlocks and fieldMetadata are required
  // Filter out entries that don't meet this requirement
  if (!treatmentBlocks || !fieldMetadata) {
    return null
  }

  // Return normalized Field object
  return {
    id: trimmedId,
    name: name.trim(),
    bounds,
    fieldInfo,
    pin,
    active,
    size,
    treatmentBlocks,
    fieldMetadata,
    ...(zones && Object.keys(zones).length > 0 ? { zones } : {}),
  }
}

/**
 * Fetches a lightweight list of fields containing only essential metadata (id, name, active, size).
 * This function does NOT fetch zones (heavy GeoJSON), making it ideal for initial field list display.
 * 
 * **Lazy Loading Pattern:**
 * Use this function for initial field list display in FieldSelector. When a field is selected,
 * use `fetchFieldDetails(fieldId)` to load the full field data with zones on-demand.
 * 
 * **Performance:**
 * - Fetches field IDs via `fetchFieldIds()`
 * - Parallel fetches info (not zones) for each field using `Promise.allSettled()`
 * - Skips fields with failed info fetches (logs warning in DEV mode)
 * - Returns empty array if no field IDs found
 * 
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to an array of MinimalSource objects (empty array if no fields found)
 * @throws Error for network errors, abort errors, or other failures
 * 
 * @example
 * ```typescript
 * // Usage in TanStack Query:
 * const { data: fieldList } = useQuery({
 *   queryKey: fieldsKeys.list(),
 *   queryFn: ({ signal }) => fetchFieldList(signal)
 * })
 * ```
 */
export async function fetchFieldList(signal?: AbortSignal): Promise<MinimalSource[]> {
  // Step 1: Fetch field IDs
  const fieldIds = await fetchFieldIds(signal)
  
  if (fieldIds.length === 0) {
    return []
  }
  
  // Step 2: Parallel fetch info (not zones) for each field using Promise.allSettled
  const fetchPromises = fieldIds.map(async (fieldId) => {
    const infoPromise = fetchFieldInfo(fieldId, signal)
    
    return Promise.allSettled([infoPromise]).then((results) => ({
      fieldId,
      infoResult: results[0],
    }))
  })
  
  const settledResults = await Promise.all(fetchPromises)
  
  // Step 3: Process settled promises and construct MinimalSource objects
  const fieldList: MinimalSource[] = []
  
  for (const { fieldId, infoResult } of settledResults) {
    // Check if this is an abort error - if so, let it propagate
    if (infoResult.status === 'rejected') {
      const error = infoResult.reason
      if (error instanceof Error && error.name === 'AbortError') {
        throw error
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error
      }
      
      // Skip fields with failed info fetches (log warning in DEV)
      if (import.meta.env.DEV) {
        console.warn(
          `[fields.api] Failed to fetch info for field ${fieldId}, skipping: ${error?.message || 'Unknown error'}`
        )
      }
      continue
    }
    
    const info = infoResult.value
    
    // Extract properties for MinimalSource
    const name = info?.field_name || fieldId
    const active = info?.active
    const size = info?.size !== undefined ? Number(info.size) : undefined
    
    fieldList.push({
      id: fieldId,
      name: typeof name === 'string' && name.trim().length > 0 ? name.trim() : fieldId,
      ...(active !== undefined && { active }),
      ...(size !== undefined && isFinite(size) && { size }),
    })
  }
  
  return fieldList
}

/**
 * Fetches full field details (zones + info) for a single field on-demand.
 * This function fetches the heavy GeoJSON zones data, making it suitable for loading
 * only when a field is selected.
 * 
 * **Lazy Loading Pattern:**
 * Use this function after a field is selected to load zones data. The lightweight
 * field list should be loaded first via `fetchFieldList()` for initial display.
 * 
 * **Error Handling:**
 * - Throws error if zones fetch fails (zones are required for Field)
 * - Uses empty object for info if info fetch fails (with DEV warning)
 * - Propagates AbortErrors for proper TanStack Query cancellation
 * 
 * @param fieldId - The field ID to fetch details for
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to a normalized Field object with zones
 * @throws Error if zones fetch fails or field data is invalid
 * 
 * @example
 * ```typescript
 * // Usage in TanStack Query:
 * const { data: detailedField } = useQuery({
 *   queryKey: fieldsKeys.detail(fieldId),
 *   queryFn: ({ signal }) => fetchFieldDetails(fieldId, signal),
 *   enabled: !!fieldId
 * })
 * ```
 */
export async function fetchFieldDetails(fieldId: string, signal?: AbortSignal): Promise<Field> {
  // Parallel fetch zones and info for the field
  const [zonesResult, infoResult] = await Promise.allSettled([
    fetchFieldZones(fieldId, signal),
    fetchFieldInfo(fieldId, signal),
  ])
  
  // Zones are required - throw error if fetch failed
  if (zonesResult.status === 'rejected') {
    const error = zonesResult.reason
    // Check if this is an abort error - if so, let it propagate
    if (error instanceof Error && error.name === 'AbortError') {
      throw error
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new Error(`Failed to fetch zones for field ${fieldId}: ${error?.message || 'Unknown error'}`)
  }
  
  const zones = zonesResult.value
  
  // Info is optional - use empty object if fetch failed
  let info: FieldInfoData | undefined
  if (infoResult.status === 'rejected') {
    const error = infoResult.reason
    // Check if this is an abort error - if so, let it propagate
    if (error instanceof Error && error.name === 'AbortError') {
      throw error
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    
    if (import.meta.env.DEV) {
      console.warn(
        `[fields.api] Failed to fetch info for field ${fieldId}, using empty object: ${error?.message || 'Unknown error'}`
      )
    }
    info = undefined
  } else {
    info = infoResult.value
  }
  
  // Construct FieldData object
  const fieldData: FieldData & { field_info?: FieldInfoData } = {
    id: 0, // Placeholder - not used in frontend
    field_id: fieldId,
    pin: null, // Not available from granular endpoints
    zones,
    field_info: info,
  }
  
  // Normalize using the helper function
  const normalizedField = normalizeFieldData(fieldData)
  
  if (!normalizedField) {
    throw new Error(`Failed to normalize field data for field ${fieldId}`)
  }
  
  return normalizedField
}

/**
 * Fetches and normalizes fields using granular backend endpoints.
 * 
 * ⚠️ **Deprecation Note:** Consider using `fetchFieldList()` + `fetchFieldDetails()` for better performance via lazy loading.
 * This function remains for backward compatibility and components needing full data upfront.
 * 
 * This function orchestrates multiple API calls: first fetches field IDs, then parallel fetches zones and info for each field.
 * Fields with missing zones are skipped. Fields with missing info use an empty object.
 * 
 * The normalization process:
 * - Extracts core properties: id (from field_id), name (from field_info.field_name)
 * - Processes geographic data: converts GeoPoint to simplified pin format and calculates bounds
 * - Extracts acres: from `field_metadata.field_acres`
 * - Derives bounds: from `field_metadata.bounding_box` polygon coordinates, with pin-based fallback if bounding_box is invalid
 * - Falls back to pin-based bounds: if bounding_box is invalid (NaN, Infinity, or min > max), creates approximate bounds from pin coordinates with delta based on field acreage
 * - Extracts treatment blocks: from `zones.treatment_blocks`
 * - Extracts field metadata: from `zones.field_metadata`
 * - Extracts optional metadata: active, size, fieldInfo
 * - Filters out invalid entries with missing required fields
 * 
 * **Granular API Approach:**
 * This function uses granular backend endpoints instead of a single bulk endpoint:
 * 1. First, fetches the list of field IDs via `/api/v1/field-info/ids`
 * 2. Then, for each field ID, parallel fetches zones and info via:
 *    - `/api/v1/field-info/field/{field_id}/zones`
 *    - `/api/v1/field-info/field/{field_id}/info`
 * 3. Constructs `FieldData` objects from the separate responses
 * 4. Applies normalization logic to convert to `Field[]`
 * 
 * **Error Handling:**
 * - Fields with failed zones fetches are skipped (with DEV warning)
 * - Fields with failed info fetches use an empty object `{}` for field_info (with DEV warning)
 * - The database `id` field is set to 0 (placeholder) as it's not used in the frontend
 * - The `pin` field is set to null as it's not available from granular endpoints; bounds are calculated from field_metadata.bounding_box with pin fallback logic
 * 
 * **Performance:**
 * Uses `Promise.allSettled` to enable parallel fetches (N fields → 2N requests, but concurrent).
 * TanStack Query will cache individual field data for future optimizations.
 * 
 * @param signal - Optional AbortSignal for request cancellation (TanStack Query integration)
 * @returns A promise that resolves to an array of normalized Field objects (empty array if no fields found)
 * @throws Error if configuration is missing or data format is invalid
 * 
 * @example
 * ```typescript
 * // Usage in TanStack Query:
 * const { data, isLoading } = useQuery({
 *   queryKey: fieldsKeys.list(),
 *   queryFn: ({ signal }) => fetchFields(signal)
 * })
 * ```
 */
export async function fetchFields(signal?: AbortSignal): Promise<Field[]> {
  // Step 1: Fetch field IDs
  const fieldIds = await fetchFieldIds(signal)
  
  if (fieldIds.length === 0) {
    return []
  }
  
  // Step 2: Parallel fetch zones and info for each field using Promise.allSettled
  // This enables concurrent requests and graceful handling of partial failures
  const fetchPromises = fieldIds.map(async (fieldId) => {
    const zonesPromise = fetchFieldZones(fieldId, signal)
    const infoPromise = fetchFieldInfo(fieldId, signal)
    
    return Promise.allSettled([zonesPromise, infoPromise]).then((results) => ({
      fieldId,
      zonesResult: results[0],
      infoResult: results[1],
    }))
  })
  
  const settledResults = await Promise.all(fetchPromises)
  
  // Check if all per-field requests failed - if so, throw an error instead of returning empty list
  const allZonesFailed = settledResults.every((result) => result.zonesResult.status === 'rejected')
  if (allZonesFailed && settledResults.length > 0) {
    const firstError = settledResults[0].zonesResult.status === 'rejected' 
      ? settledResults[0].zonesResult.reason 
      : new Error('All field requests failed')
    throw new Error(`All field requests failed: ${firstError?.message || 'Unknown error'}`)
  }
  
  // Step 3: Process settled promises and construct FieldData objects
  const fieldDataArray: (FieldData & { field_info?: FieldInfoData })[] = []
  
  for (const { fieldId, zonesResult, infoResult } of settledResults) {
    // Skip field if zones fetch failed (but don't catch abort errors - let them bubble)
    if (zonesResult.status === 'rejected') {
      // Check if this is an abort error - if so, let it propagate
      const error = zonesResult.reason
      if (error instanceof Error && error.name === 'AbortError') {
        throw error
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error
      }
      
      if (import.meta.env.DEV) {
        console.warn(
          `[fields.api] Failed to fetch zones for field ${fieldId}: ${error?.message || 'Unknown error'}`
        )
      }
      continue
    }
    
    const zones = zonesResult.value
    
    // Use undefined for field_info if info fetch failed (instead of empty object)
    let fieldInfo: FieldInfoData | undefined
    if (infoResult.status === 'rejected') {
      // Check if this is an abort error - if so, let it propagate
      const error = infoResult.reason
      if (error instanceof Error && error.name === 'AbortError') {
        throw error
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error
      }
      
      if (import.meta.env.DEV) {
        console.warn(
          `[fields.api] Failed to fetch info for field ${fieldId}, field_info will be undefined: ${error?.message || 'Unknown error'}`
        )
      }
      fieldInfo = undefined
    } else {
      fieldInfo = infoResult.value
    }
    
    // Construct FieldData object with placeholder id and null pin
    // The database id field is not used in the frontend, so we use 0 as placeholder
    // The pin field is not available from granular endpoints, so we set it to null
    const fieldData: FieldData & { field_info?: FieldInfoData } = {
      id: 0, // Placeholder - not used in frontend
      field_id: fieldId,
      pin: null, // Not available from granular endpoints
      zones,
      field_info: fieldInfo,
    }
    
    fieldDataArray.push(fieldData)
  }
  
  // Handle empty-body/204 responses - return empty array instead of throwing
  if (fieldDataArray.length === 0) {
    return []
  }

  // Validate array response
  if (!Array.isArray(fieldDataArray)) {
    throw new Error('Invalid data format: expected an array')
  }

  // Normalize data: map over the array and transform each item to match the Field interface
  const normalizedFields: Field[] = fieldDataArray
    .map((item: FieldData & { field_info?: FieldInfoData }) => normalizeFieldData(item))
    .filter((item): item is Field => item !== null)

  // Return normalized fields (empty array if no valid fields found)
  return normalizedFields
}

