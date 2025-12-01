import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchFieldIds, fetchFieldZones, fetchFieldInfo } from '@/services/fields/fields.api'
import { get } from '@/lib/api-client'
import { config } from '@/services/api/config'
import type {
  FieldIdsResponse,
  FieldZones,
  FieldInfoData,
} from '@/types/api/fields'
import { ApiError } from '@/lib/api-client'

// Mock the API client
vi.mock('@/lib/api-client', () => ({
  get: vi.fn(),
  ApiError: class ApiError extends Error {
    status: number
    statusText: string
    url: string
    body?: any

    constructor(status: number, statusText: string, url: string, body?: any) {
      super(`HTTP ${status} ${statusText} - ${url}`)
      this.name = 'ApiError'
      this.status = status
      this.statusText = statusText
      this.url = url
      this.body = body
    }
  },
}))

// Mock the config
vi.mock('@/services/api/config', () => ({
  config: {
    tricBackendApiUrl: 'https://api.example.com',
  },
}))

describe('fetchFieldIds', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should fetch and return field IDs successfully', async () => {
    const mockResponse: FieldIdsResponse = {
      field_ids: ['field-1', 'field-2', 'field-3'],
    }

    vi.mocked(get).mockResolvedValue(mockResponse)

    const result = await fetchFieldIds()

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/ids',
      { signal: undefined }
    )
    expect(result).toEqual(['field-1', 'field-2', 'field-3'])
  })

  it('should pass AbortSignal to the API client', async () => {
    const mockResponse: FieldIdsResponse = {
      field_ids: ['field-1'],
    }
    const abortController = new AbortController()
    const signal = abortController.signal

    vi.mocked(get).mockResolvedValue(mockResponse)

    await fetchFieldIds(signal)

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/ids',
      { signal }
    )
  })

  it('should return empty array for 204/empty-body responses', async () => {
    vi.mocked(get).mockResolvedValue(undefined)

    const result = await fetchFieldIds()

    expect(result).toEqual([])
  })

  it('should return empty array when data is null', async () => {
    vi.mocked(get).mockResolvedValue(null)

    const result = await fetchFieldIds()

    expect(result).toEqual([])
  })

  it('should return empty array when field_ids is missing', async () => {
    vi.mocked(get).mockResolvedValue({} as FieldIdsResponse)

    const result = await fetchFieldIds()

    expect(result).toEqual([])
  })

  it('should return empty array when field_ids is not an array', async () => {
    vi.mocked(get).mockResolvedValue({
      field_ids: 'not-an-array',
    } as unknown as FieldIdsResponse)

    const result = await fetchFieldIds()

    expect(result).toEqual([])
  })

  it('should propagate network errors', async () => {
    const networkError = new Error('Network error: Failed to fetch')
    vi.mocked(get).mockRejectedValue(networkError)

    await expect(fetchFieldIds()).rejects.toThrow('Network error: Failed to fetch')
  })

  it('should propagate abort errors', async () => {
    const abortError = new DOMException('The operation was aborted.', 'AbortError')
    vi.mocked(get).mockRejectedValue(abortError)

    await expect(fetchFieldIds()).rejects.toThrow('The operation was aborted.')
  })

  it('should propagate API errors', async () => {
    const apiError = new ApiError(500, 'Internal Server Error', 'https://api.example.com/api/v1/field-info/ids')
    vi.mocked(get).mockRejectedValue(apiError)

    await expect(fetchFieldIds()).rejects.toThrow(apiError)
  })
})

describe('fetchFieldZones', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should fetch and return field zones successfully', async () => {
    const mockZones: FieldZones = {
      field_metadata: {
        field_id: 1,
        field_acres: 10.5,
        bounding_box: {
          type: 'Polygon',
          coordinates: [[[-120, 35], [-119, 35], [-119, 36], [-120, 36], [-120, 35]]],
        },
      },
      zones: {
        treatment_blocks: [],
      },
    }

    vi.mocked(get).mockResolvedValue(mockZones)

    const result = await fetchFieldZones('field-1')

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/field/field-1/zones',
      { signal: undefined }
    )
    expect(result).toEqual(mockZones)
  })

  it('should URL-encode field ID in the request', async () => {
    const mockZones: FieldZones = {
      field_metadata: {
        field_id: 1,
        field_acres: 10.5,
        bounding_box: {
          type: 'Polygon',
          coordinates: [[[-120, 35], [-119, 35], [-119, 36], [-120, 36], [-120, 35]]],
        },
      },
      zones: {
        treatment_blocks: [],
      },
    }

    vi.mocked(get).mockResolvedValue(mockZones)

    await fetchFieldZones('field with spaces')

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/field/field%20with%20spaces/zones',
      { signal: undefined }
    )
  })

  it('should pass AbortSignal to the API client', async () => {
    const mockZones: FieldZones = {
      field_metadata: {
        field_id: 1,
        field_acres: 10.5,
        bounding_box: {
          type: 'Polygon',
          coordinates: [[[-120, 35], [-119, 35], [-119, 36], [-120, 36], [-120, 35]]],
        },
      },
      zones: {
        treatment_blocks: [],
      },
    }
    const abortController = new AbortController()
    const signal = abortController.signal

    vi.mocked(get).mockResolvedValue(mockZones)

    await fetchFieldZones('field-1', signal)

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/field/field-1/zones',
      { signal }
    )
  })

  it('should propagate network errors', async () => {
    const networkError = new Error('Network error: Failed to fetch')
    vi.mocked(get).mockRejectedValue(networkError)

    await expect(fetchFieldZones('field-1')).rejects.toThrow('Network error: Failed to fetch')
  })

  it('should propagate abort errors', async () => {
    const abortError = new DOMException('The operation was aborted.', 'AbortError')
    vi.mocked(get).mockRejectedValue(abortError)

    await expect(fetchFieldZones('field-1')).rejects.toThrow('The operation was aborted.')
  })

  it('should propagate API errors', async () => {
    const apiError = new ApiError(404, 'Not Found', 'https://api.example.com/api/v1/field-info/field/field-1/zones')
    vi.mocked(get).mockRejectedValue(apiError)

    await expect(fetchFieldZones('field-1')).rejects.toThrow(apiError)
  })
})

describe('fetchFieldInfo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should fetch and return field info successfully', async () => {
    const mockInfo: FieldInfoData = {
      version: 1,
      company: 'Test Company',
      field_name: 'Test Field',
      season: 'Spring',
      year: '2024',
      size: 10.5,
      planting_date: '2024-01-01',
      treatment_start_date: '2024-02-01',
      treatment_end_date: '2024-03-01',
      total_passes: 5,
      active: true,
      treatments_per_cycle: 2,
      robots: {},
      edits: [],
    }

    vi.mocked(get).mockResolvedValue(mockInfo)

    const result = await fetchFieldInfo('field-1')

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/field/field-1/info',
      { signal: undefined }
    )
    expect(result).toEqual(mockInfo)
  })

  it('should URL-encode field ID in the request', async () => {
    const mockInfo: FieldInfoData = {
      version: 1,
      company: 'Test Company',
      field_name: 'Test Field',
      season: 'Spring',
      year: '2024',
      size: 10.5,
      planting_date: '2024-01-01',
      treatment_start_date: '2024-02-01',
      treatment_end_date: '2024-03-01',
      total_passes: 5,
      active: true,
      treatments_per_cycle: 2,
      robots: {},
      edits: [],
    }

    vi.mocked(get).mockResolvedValue(mockInfo)

    await fetchFieldInfo('field with spaces')

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/field/field%20with%20spaces/info',
      { signal: undefined }
    )
  })

  it('should pass AbortSignal to the API client', async () => {
    const mockInfo: FieldInfoData = {
      version: 1,
      company: 'Test Company',
      field_name: 'Test Field',
      season: 'Spring',
      year: '2024',
      size: 10.5,
      planting_date: '2024-01-01',
      treatment_start_date: '2024-02-01',
      treatment_end_date: '2024-03-01',
      total_passes: 5,
      active: true,
      treatments_per_cycle: 2,
      robots: {},
      edits: [],
    }
    const abortController = new AbortController()
    const signal = abortController.signal

    vi.mocked(get).mockResolvedValue(mockInfo)

    await fetchFieldInfo('field-1', signal)

    expect(get).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/field-info/field/field-1/info',
      { signal }
    )
  })

  it('should propagate network errors', async () => {
    const networkError = new Error('Network error: Failed to fetch')
    vi.mocked(get).mockRejectedValue(networkError)

    await expect(fetchFieldInfo('field-1')).rejects.toThrow('Network error: Failed to fetch')
  })

  it('should propagate abort errors', async () => {
    const abortError = new DOMException('The operation was aborted.', 'AbortError')
    vi.mocked(get).mockRejectedValue(abortError)

    await expect(fetchFieldInfo('field-1')).rejects.toThrow('The operation was aborted.')
  })

  it('should propagate API errors', async () => {
    const apiError = new ApiError(404, 'Not Found', 'https://api.example.com/api/v1/field-info/field/field-1/info')
    vi.mocked(get).mockRejectedValue(apiError)

    await expect(fetchFieldInfo('field-1')).rejects.toThrow(apiError)
  })

  it('should handle malformed payloads by propagating errors', async () => {
    // Simulate a malformed response that causes JSON parsing to fail
    const parseError = new Error('Unexpected token < in JSON at position 0')
    vi.mocked(get).mockRejectedValue(parseError)

    await expect(fetchFieldInfo('field-1')).rejects.toThrow('Unexpected token < in JSON at position 0')
  })
})

