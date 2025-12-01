import { type QueryFunctionContext } from '@tanstack/react-query'

/**
 * Options for API client requests
 */
export interface ApiClientOptions {
  /** Optional abort signal for request cancellation */
  signal?: AbortSignal
  /** Optional custom headers */
  headers?: Record<string, string>
  /** HTTP method */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  /** Optional request body (will be JSON stringified) */
  body?: any
}

/**
 * API error class with structured error information
 */
export class ApiError extends Error {
  /** HTTP status code */
  status: number
  /** HTTP status text */
  statusText: string
  /** Request URL */
  url: string
  /** Optional error response body */
  body?: any

  constructor(status: number, statusText: string, url: string, body?: any) {
    super(`HTTP ${status} ${statusText} - ${url}`)
    this.name = 'ApiError'
    this.status = status
    this.statusText = statusText
    this.url = url
    this.body = body
  }
}

/**
 * Core API client function that wraps fetch with TypeScript support,
 * AbortSignal integration, and structured error handling.
 * 
 * Compatible with TanStack Query's queryFn signature when used with createQueryFn.
 * 
 * @param url - The URL to fetch
 * @param options - Optional request configuration
 * @returns A promise that resolves to the typed response data
 * @throws ApiError if the request fails or the response is not ok
 */
async function apiClient<T>(url: string, options?: ApiClientOptions): Promise<T> {
  const {
    signal,
    headers: customHeaders = {},
    method = 'GET',
    body,
  } = options || {}

  try {
    const fetchOptions: RequestInit = {
      method,
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...customHeaders,
      },
    }

    if (body !== undefined && method !== 'GET') {
      fetchOptions.body = JSON.stringify(body)
    }

    const response = await fetch(url, fetchOptions)

    if (!response.ok) {
      let errorBody: any
      
      // Attempt to read error body (guarded to avoid double-read errors)
      try {
        const contentType = response.headers.get('content-type')
        if (contentType?.includes('application/json')) {
          errorBody = await response.clone().json()
        } else if (contentType?.includes('text/')) {
          const errorText = await response.clone().text()
          if (errorText && errorText.length < 200) {
            errorBody = errorText
          }
        }
      } catch {
        // Ignore errors when reading body for error message
      }

      throw new ApiError(
        response.status,
        response.statusText,
        response.url,
        errorBody
      )
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return undefined as T
    }

    // Handle empty body (content-length: 0)
    const contentLength = response.headers.get('content-length')
    if (contentLength === '0') {
      return undefined as T
    }

    return response.json() as Promise<T>
  } catch (error) {
    // Re-throw ApiError as-is
    if (error instanceof ApiError) {
      throw error
    }
    
    // Wrap network errors and other errors
    if (error instanceof Error) {
      throw new Error(`Network error: ${error.message}`)
    }
    
    throw new Error('Unknown error occurred')
  }
}

/**
 * Performs a GET request to the specified URL.
 * 
 * @param url - The URL to fetch
 * @param options - Optional request configuration (excluding method and body)
 * @returns A promise that resolves to the typed response data
 */
export function get<T>(
  url: string,
  options?: Omit<ApiClientOptions, 'method' | 'body'>
): Promise<T> {
  return apiClient<T>(url, { ...options, method: 'GET' })
}

/**
 * Performs a POST request to the specified URL with optional body data.
 * 
 * @param url - The URL to post to
 * @param body - Optional data to send in the request body
 * @param options - Optional request configuration (excluding method and body)
 * @returns A promise that resolves to the typed response data
 */
export function post<T>(
  url: string,
  body?: any,
  options?: Omit<ApiClientOptions, 'method' | 'body'>
): Promise<T> {
  return apiClient<T>(url, { ...options, method: 'POST', body })
}

/**
 * Performs a PATCH request to the specified URL with optional body data.
 * 
 * @param url - The URL to patch
 * @param body - Optional data to send in the request body
 * @param options - Optional request configuration (excluding method and body)
 * @returns A promise that resolves to the typed response data
 * 
 * @example
 * ```typescript
 * const updated = await patch<User>('/api/users/123', { name: 'John' })
 * ```
 */
export function patch<T>(
  url: string,
  body?: any,
  options?: Omit<ApiClientOptions, 'method' | 'body'>
): Promise<T> {
  return apiClient<T>(url, { ...options, method: 'PATCH', body })
}

/**
 * Performs a DELETE request to the specified URL.
 * 
 * @param url - The URL to delete
 * @param options - Optional request configuration (excluding method and body)
 * @returns A promise that resolves to the typed response data (often void/undefined for 204 responses)
 * 
 * @example
 * ```typescript
 * await del('/api/users/123')
 * ```
 */
export function del<T>(
  url: string,
  options?: Omit<ApiClientOptions, 'method' | 'body'>
): Promise<T> {
  return apiClient<T>(url, { ...options, method: 'DELETE' })
}

/**
 * Creates a query function compatible with TanStack Query's queryFn signature.
 * 
 * The returned function extracts the AbortSignal from QueryFunctionContext
 * and passes it to the API client, enabling automatic request cancellation.
 * 
 * @param url - The URL to fetch, or a function that returns a URL based on query context
 * @returns A function compatible with TanStack Query's queryFn signature
 * 
 * @example
 * ```typescript
 * const queryFn = createQueryFn<Source[]>('/api/sources')
 * // Use in useQuery: useQuery({ queryKey: ['sources'], queryFn })
 * ```
 * 
 * @example
 * ```typescript
 * const queryFn = createQueryFn<Source[]>((context) => {
 *   const id = context.queryKey[1] as string
 *   return `/api/sources/${id}`
 * })
 * ```
 */
export function createQueryFn<T>(
  url: string | ((context: QueryFunctionContext) => string)
): (context: QueryFunctionContext) => Promise<T> {
  return (context: QueryFunctionContext) => {
    const urlString = typeof url === 'function' ? url(context) : url
    return apiClient<T>(urlString, { signal: context.signal })
  }
}

export default apiClient

