import { get, post, patch, del } from '@/lib/api-client'
import { config } from '@/services/api/config'
import type {
  CreateJobRequest,
  UpdateJobRequest,
  JobFilters,
  JobResponse,
  JobListResponse,
  JobSummaryResponse,
} from '@/types/api/jobs'
import { ApiError } from '@/lib/api-client'

/**
 * Creates a new job in the backend.
 * 
 * Submits a job creation request to the API and returns the created job
 * with generated identifiers and timestamps.
 * 
 * @param request - The job creation request data
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to the created JobResponse
 * @throws ApiError if the request fails or validation errors occur
 * 
 * @example
 * ```typescript
 * const request: CreateJobRequest = {
 *   field_id: 'field-123',
 *   pass_count: 5,
 *   row_count: 30,
 *   acres: 10.5,
 *   passes: { type: 'FeatureCollection', features: [...] }
 * }
 * const job = await createJob(request)
 * console.log('Created job:', job.job_id)
 * ```
 */
export async function createJob(
  request: CreateJobRequest,
  signal?: AbortSignal
): Promise<JobResponse> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/jobs`

  try {
    return await post<JobResponse>(url, request, { signal })
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error('[jobs.api] createJob failed:', error)
    }
    throw error
  }
}

/**
 * Fetches a list of jobs with optional filters.
 * 
 * Supports filtering by field, robot, status, and pagination.
 * Returns an unwrapped array of jobs (not wrapped in a response object).
 * 
 * @param filters - Optional filters for the job list query
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to an array of JobResponse objects
 * @throws ApiError if the request fails
 * 
 * @example
 * ```typescript
 * // Fetch all jobs for a field
 * const jobs = await getJobs({ field_id: 'field-123' })
 * 
 * // Fetch pending jobs with pagination
 * const pendingJobs = await getJobs({
 *   status: JobStatus.PENDING,
 *   skip: 0,
 *   limit: 10
 * })
 * ```
 */
export async function getJobs(
  filters?: JobFilters,
  signal?: AbortSignal
): Promise<JobListResponse> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  let url = `${base}/api/v1/jobs`

  // Build query string from filters
  if (filters) {
    const params = new URLSearchParams()
    if (filters.field_id) params.append('field_id', filters.field_id)
    if (filters.robot_id) params.append('robot_id', filters.robot_id)
    if (filters.status) params.append('status', filters.status)
    if (filters.skip !== undefined) params.append('skip', filters.skip.toString())
    if (filters.limit !== undefined) params.append('limit', filters.limit.toString())

    const queryString = params.toString()
    if (queryString) {
      url += `?${queryString}`
    }
  }

  try {
    const data = await get<JobListResponse>(url, { signal })

    // Handle empty-body/204 responses - return empty array instead of throwing
    if (data === undefined) {
      return []
    }

    // Validate array response
    if (!Array.isArray(data)) {
      throw new Error('Invalid data format: expected an array')
    }

    return data
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error('[jobs.api] getJobs failed:', error)
    }
    throw error
  }
}

/**
 * Fetches a single job by its job_id.
 * 
 * @param jobId - The job identifier (job_id string)
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to the JobResponse
 * @throws ApiError with status 404 if the job is not found
 * 
 * @example
 * ```typescript
 * const job = await getJob('job-123')
 * console.log('Job status:', job.status)
 * ```
 */
export async function getJob(jobId: string, signal?: AbortSignal): Promise<JobResponse> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/jobs/${jobId}`

  try {
    return await get<JobResponse>(url, { signal })
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error('[jobs.api] getJob failed:', error)
    }
    throw error
  }
}

/**
 * Updates an existing job with partial data.
 * 
 * Only provided fields will be updated. Supports updating robot assignment,
 * scheduled date, status, and notes.
 * 
 * @param jobId - The job identifier (job_id string)
 * @param request - Partial update request data
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to the updated JobResponse
 * @throws ApiError if the request fails or the job is not found
 * 
 * @example
 * ```typescript
 * const updated = await updateJob('job-123', {
 *   status: JobStatus.SCHEDULED,
 *   robot_id: 'luna-001',
 *   scheduled_date: '2024-01-15T10:00:00Z'
 * })
 * ```
 */
export async function updateJob(
  jobId: string,
  request: UpdateJobRequest,
  signal?: AbortSignal
): Promise<JobResponse> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/jobs/${jobId}`

  try {
    return await patch<JobResponse>(url, request, { signal })
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error('[jobs.api] updateJob failed:', error)
    }
    throw error
  }
}

/**
 * Deletes a job from the backend.
 * 
 * Only pending or cancelled jobs can be deleted. Attempting to delete
 * jobs in other states will result in an error.
 * 
 * @param jobId - The job identifier (job_id string)
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to void (204 No Content)
 * @throws ApiError if the request fails, the job is not found, or the job cannot be deleted
 * 
 * @example
 * ```typescript
 * await deleteJob('job-123')
 * console.log('Job deleted successfully')
 * ```
 */
export async function deleteJob(jobId: string, signal?: AbortSignal): Promise<void> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/jobs/${jobId}`

  try {
    return await del<void>(url, { signal })
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error('[jobs.api] deleteJob failed:', error)
    }
    throw error
  }
}

/**
 * Fetches job summary statistics for a specific field.
 * 
 * Returns aggregate statistics including total jobs, breakdown by status,
 * and total acreage for all jobs associated with the field.
 * 
 * @param fieldId - The field identifier
 * @param signal - Optional AbortSignal for request cancellation
 * @returns A promise that resolves to the JobSummaryResponse
 * @throws ApiError if the request fails
 * 
 * @example
 * ```typescript
 * const summary = await getFieldJobSummary('field-123')
 * console.log('Total jobs:', summary.total_jobs)
 * console.log('Pending:', summary.by_status[JobStatus.PENDING])
 * console.log('Total acres:', summary.total_acres)
 * ```
 */
export async function getFieldJobSummary(
  fieldId: string,
  signal?: AbortSignal
): Promise<JobSummaryResponse> {
  const base = config.tricBackendApiUrl.replace(/\/+$/, '')
  const url = `${base}/api/v1/jobs/field/${fieldId}/summary`

  try {
    return await get<JobSummaryResponse>(url, { signal })
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error('[jobs.api] getFieldJobSummary failed:', error)
    }
    throw error
  }
}


