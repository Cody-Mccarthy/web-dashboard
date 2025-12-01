import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryResult,
  type UseMutationResult,
} from '@tanstack/react-query'
import {
  createJob,
  getJobs,
  getJob,
  updateJob,
  deleteJob,
  getFieldJobSummary,
} from './jobs.api'
import { jobsKeys } from './jobs.keys'
import type {
  CreateJobRequest,
  UpdateJobRequest,
  JobFilters,
  JobResponse,
  JobListResponse,
  JobSummaryResponse,
} from '@/types/api/jobs'

/**
 * Hook for fetching a list of jobs with optional filters using TanStack Query.
 * 
 * Provides automatic caching, background refetching, error handling, and loading states.
 * The query inherits global configuration from the query client (5 minute staleTime,
 * 10 minute gcTime, 1 retry).
 * 
 * @param filters - Optional filters for the job list query
 * @returns TanStack Query result with JobListResponse data, loading states, and error handling
 * 
 * @example
 * ```typescript
 * // Fetch all jobs for a field
 * const { data: jobs = [], isLoading, error } = useJobsQuery({ field_id: 'field-123' })
 * 
 * if (isLoading) return <div>Loading...</div>
 * if (error) return <div>Error: {error.message}</div>
 * 
 * return <JobList jobs={jobs} />
 * ```
 * 
 * **Return Value Properties:**
 * - `data: JobListResponse | undefined` - The jobs array
 * - `isLoading: boolean` - True during initial fetch
 * - `isError: boolean` - True if query failed
 * - `error: Error | null` - Error object if query failed
 * - `refetch: () => void` - Manual refetch function
 * - Plus other TanStack Query utilities (isFetching, isSuccess, etc.)
 */
export function useJobsQuery(
  filters?: JobFilters
): UseQueryResult<JobListResponse, Error> {
  return useQuery<JobListResponse, Error>({
    queryKey: jobsKeys.list(filters),
    queryFn: ({ signal }) => getJobs(filters, signal),
    // Inherits from global config:
    // - staleTime: 5 minutes (jobs don't change frequently)
    // - gcTime: 10 minutes
    // - retry: 1
  })
}

/**
 * Hook for fetching a single job by ID using TanStack Query.
 * 
 * Provides automatic caching, background refetching, error handling, and loading states.
 * The query is only enabled when a jobId is provided.
 * 
 * @param jobId - The job identifier (job_id string)
 * @returns TanStack Query result with JobResponse data, loading states, and error handling
 * 
 * @example
 * ```typescript
 * const { data: job, isLoading, error } = useJobQuery('job-123')
 * 
 * if (isLoading) return <div>Loading job...</div>
 * if (error) return <div>Error: {error.message}</div>
 * if (!job) return <div>Job not found</div>
 * 
 * return <JobDetail job={job} />
 * ```
 * 
 * **Return Value Properties:**
 * - `data: JobResponse | undefined` - The job data
 * - `isLoading: boolean` - True during initial fetch
 * - `isError: boolean` - True if query failed
 * - `error: Error | null` - Error object if query failed
 * - `refetch: () => void` - Manual refetch function
 * - Plus other TanStack Query utilities
 */
export function useJobQuery(jobId: string): UseQueryResult<JobResponse, Error> {
  return useQuery<JobResponse, Error>({
    queryKey: jobsKeys.detail(jobId),
    queryFn: ({ signal }) => getJob(jobId, signal),
    enabled: !!jobId,
    // Inherits from global config
  })
}

/**
 * Hook for fetching job summary statistics for a field using TanStack Query.
 * 
 * Provides aggregate statistics including total jobs, breakdown by status,
 * and total acreage. The query is only enabled when a fieldId is provided.
 * 
 * @param fieldId - The field identifier
 * @returns TanStack Query result with JobSummaryResponse data, loading states, and error handling
 * 
 * @example
 * ```typescript
 * const { data: summary, isLoading } = useFieldJobSummaryQuery('field-123')
 * 
 * if (isLoading) return <div>Loading summary...</div>
 * if (!summary) return null
 * 
 * return (
 *   <div>
 *     <p>Total jobs: {summary.total_jobs}</p>
 *     <p>Pending: {summary.by_status[JobStatus.PENDING]}</p>
 *     <p>Total acres: {summary.total_acres}</p>
 *   </div>
 * )
 * ```
 * 
 * **Return Value Properties:**
 * - `data: JobSummaryResponse | undefined` - The summary statistics
 * - `isLoading: boolean` - True during initial fetch
 * - `isError: boolean` - True if query failed
 * - `error: Error | null` - Error object if query failed
 * - `refetch: () => void` - Manual refetch function
 * - Plus other TanStack Query utilities
 */
export function useFieldJobSummaryQuery(
  fieldId: string
): UseQueryResult<JobSummaryResponse, Error> {
  return useQuery<JobSummaryResponse, Error>({
    queryKey: jobsKeys.fieldSummary(fieldId),
    queryFn: ({ signal }) => getFieldJobSummary(fieldId, signal),
    enabled: !!fieldId,
    // Inherits from global config
  })
}

/**
 * Hook for creating a new job using TanStack Query mutation.
 * 
 * Provides mutation state management, error handling, and automatic cache invalidation.
 * On success, invalidates job lists and summaries to refresh the UI.
 * 
 * @returns Mutation result with mutate function, loading states, and error handling
 * 
 * @example
 * ```typescript
 * const createJob = useCreateJobMutation()
 * 
 * const handleSave = () => {
 *   createJob.mutate(jobRequest, {
 *     onSuccess: (job) => {
 *       console.log('Created job:', job.job_id)
 *       // Navigate to job detail or show success message
 *     },
 *     onError: (error) => {
 *       console.error('Failed to create job:', error)
 *       // Show error message to user
 *     }
 *   })
 * }
 * 
 * return (
 *   <button onClick={handleSave} disabled={createJob.isLoading}>
 *     {createJob.isLoading ? 'Saving...' : 'Save Job'}
 *   </button>
 * )
 * ```
 * 
 * **Return Value Properties:**
 * - `mutate: (variables, options?) => void` - Function to trigger the mutation
 * - `mutateAsync: (variables) => Promise<JobResponse>` - Async version that returns a promise
 * - `isLoading: boolean` - True while mutation is in progress
 * - `isError: boolean` - True if mutation failed
 * - `error: Error | null` - Error object if mutation failed
 * - `isSuccess: boolean` - True if mutation succeeded
 * - `data: JobResponse | undefined` - The created job response
 * - Plus other TanStack Query mutation utilities
 */
export function useCreateJobMutation(): UseMutationResult<
  JobResponse,
  Error,
  CreateJobRequest
> {
  const queryClient = useQueryClient()

  return useMutation<JobResponse, Error, CreateJobRequest>({
    mutationFn: (request) => createJob(request),
    onSuccess: (data) => {
      // Invalidate job lists to refresh the UI
      queryClient.invalidateQueries({ queryKey: jobsKeys.lists() })
      // Invalidate summaries to update statistics
      queryClient.invalidateQueries({ queryKey: jobsKeys.summaries() })
      
      if (import.meta.env.DEV) {
        console.info('[useCreateJobMutation] Job created successfully:', data.job_id)
      }
    },
  })
}

/**
 * Hook for updating an existing job using TanStack Query mutation.
 * 
 * Provides mutation state management, error handling, and automatic cache invalidation.
 * On success, invalidates the specific job, job lists, and field summary.
 * 
 * @param jobId - The job identifier (job_id string)
 * @returns Mutation result with mutate function, loading states, and error handling
 * 
 * @example
 * ```typescript
 * const updateJob = useUpdateJobMutation('job-123')
 * 
 * const handleUpdate = () => {
 *   updateJob.mutate({
 *     status: JobStatus.SCHEDULED,
 *     robot_id: 'luna-001'
 *   }, {
 *     onSuccess: (job) => {
 *       console.log('Updated job:', job.job_id)
 *     }
 *   })
 * }
 * ```
 * 
 * **Return Value Properties:**
 * - `mutate: (variables, options?) => void` - Function to trigger the mutation
 * - `mutateAsync: (variables) => Promise<JobResponse>` - Async version that returns a promise
 * - `isLoading: boolean` - True while mutation is in progress
 * - `isError: boolean` - True if mutation failed
 * - `error: Error | null` - Error object if mutation failed
 * - `isSuccess: boolean` - True if mutation succeeded
 * - `data: JobResponse | undefined` - The updated job response
 * - Plus other TanStack Query mutation utilities
 */
export function useUpdateJobMutation(
  jobId: string
): UseMutationResult<JobResponse, Error, UpdateJobRequest> {
  const queryClient = useQueryClient()

  return useMutation<JobResponse, Error, UpdateJobRequest>({
    mutationFn: (request) => updateJob(jobId, request),
    onSuccess: (data) => {
      // Invalidate the specific job detail
      queryClient.invalidateQueries({ queryKey: jobsKeys.detail(jobId) })
      // Invalidate job lists to refresh the UI
      queryClient.invalidateQueries({ queryKey: jobsKeys.lists() })
      // Invalidate field summary if field_id is available
      if (data.field_id) {
        queryClient.invalidateQueries({
          queryKey: jobsKeys.fieldSummary(data.field_id),
        })
      }
      
      if (import.meta.env.DEV) {
        console.info('[useUpdateJobMutation] Job updated successfully:', data.job_id)
      }
    },
  })
}

/**
 * Hook for deleting a job using TanStack Query mutation.
 * 
 * Provides mutation state management, error handling, and automatic cache invalidation.
 * On success, invalidates job lists and removes the job from cache.
 * 
 * @returns Mutation result with mutate function, loading states, and error handling
 * 
 * @example
 * ```typescript
 * const deleteJob = useDeleteJobMutation()
 * 
 * const handleDelete = () => {
 *   if (confirm('Are you sure you want to delete this job?')) {
 *     deleteJob.mutate('job-123', {
 *       onSuccess: () => {
 *         console.log('Job deleted successfully')
 *         // Navigate away or refresh list
 *       },
 *       onError: (error) => {
 *         console.error('Failed to delete job:', error)
 *         // Show error message (e.g., job cannot be deleted if not pending/cancelled)
 *       }
 *     })
 *   }
 * }
 * ```
 * 
 * **Return Value Properties:**
 * - `mutate: (variables, options?) => void` - Function to trigger the mutation (jobId as parameter)
 * - `mutateAsync: (variables) => Promise<void>` - Async version that returns a promise
 * - `isLoading: boolean` - True while mutation is in progress
 * - `isError: boolean` - True if mutation failed
 * - `error: Error | null` - Error object if mutation failed
 * - `isSuccess: boolean` - True if mutation succeeded
 * - Plus other TanStack Query mutation utilities
 */
export function useDeleteJobMutation(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient()

  return useMutation<void, Error, string>({
    mutationFn: (jobId) => deleteJob(jobId),
    onSuccess: (_, jobId) => {
      // Remove the job from cache
      queryClient.removeQueries({ queryKey: jobsKeys.detail(jobId) })
      // Invalidate job lists to refresh the UI
      queryClient.invalidateQueries({ queryKey: jobsKeys.lists() })
      
      if (import.meta.env.DEV) {
        console.info('[useDeleteJobMutation] Job deleted successfully:', jobId)
      }
    },
  })
}

