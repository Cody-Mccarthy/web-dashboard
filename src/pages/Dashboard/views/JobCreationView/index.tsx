import { Fragment, useState, useMemo, useCallback, useId, useEffect, type ReactElement } from 'react'
import { ArrowPathIcon } from '@heroicons/react/24/outline'

import { Widget, ActiveSelection, SelectionCount, ControlsWidget, PassList } from '@/pages/Dashboard/components/widgets'
import { createGroupedRowFeatures } from '@/lib/map/job-geometry'
import { useJobStore, selectRobotModel, selectCurrentFieldId } from '@/stores/pages/dashboard/job-store'
import { ROBOT_MODELS } from '@/types/domain/job'
import type { JobCreationViewProps } from '@/types/ui/view'

export function JobCreationView({ source, fields, isLoading, isError, error, mapRef }: JobCreationViewProps): ReactElement {
  const selectId = useId()

  // Local state for generation workflow
  const [isGenerating, setIsGenerating] = useState(false)
  const [groupCount, setGroupCount] = useState<number | null>(null)
  const [generationError, setGenerationError] = useState<string | null>(null)
  const [groupsOmittedWarning, setGroupsOmittedWarning] = useState<string | null>(null)
  const [liveRegionText, setLiveRegionText] = useState<string>('')

  // Store integration
  const selectedRobotModel = useJobStore(selectRobotModel)
  const currentFieldId = useJobStore(selectCurrentFieldId)
  const setRobotModel = useJobStore((state) => state.setRobotModel)
  const setCurrentFieldId = useJobStore((state) => state.setCurrentFieldId)
  const setGroupedGeometries = useJobStore((state) => state.setGroupedGeometries)

  // Extract current field from fields array
  const field = useMemo(
    () => fields.find((f) => f.id === source.id),
    [fields, source.id],
  )

  const handleRobotChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value
    if (!value) {
      setRobotModel(null)
      setGroupCount(null)
      setGroupedGeometries(null)
      return
    }

    const nextModel = ROBOT_MODELS.find((model) => model.id === value) ?? null
    setRobotModel(nextModel)
    setGroupCount(null)
    setGroupedGeometries(null)
  }

  // Clear grouped geometries when navigating to job creation for a different field
  useEffect(() => {
    if (currentFieldId !== null && currentFieldId !== source.id) {
      setGroupedGeometries(null)
      setGroupCount(null)
    }
  }, [currentFieldId, source.id, setGroupedGeometries])

  // Step 1: Robot selection and generation
  // Map layers will auto-update via useMapLayers hook when robot model is selected
  const handleGenerateGroups = useCallback(() => {
    try {
      // Clear any prior grouped geometry state before starting a new generation
      setGroupedGeometries(null)
      setGroupCount(null)
      setGenerationError(null)
      setGroupsOmittedWarning(null)

      // Validate robot model selection
      if (!selectedRobotModel) {
        setGenerationError('Please select a robot model first')
        return
      }

      // Validate field and treatment blocks
      if (!field) {
        setGenerationError('Field data not found')
        return
      }

      if (!field.treatmentBlocks || field.treatmentBlocks.length === 0) {
        setGenerationError('No treatment blocks found for this field')
        return
      }

      setIsGenerating(true)

      // Generate grouped row features using proximity-based grouping
      // This groups rows by spatial proximity instead of sequential row_id,
      // which prevents large bounding boxes when row_ids are not spatially contiguous
      const result = createGroupedRowFeatures(
        field.treatmentBlocks,
        selectedRobotModel.rowSpacing,
        true, // useProximity = true
        0.001, // maxDistance = 0.001 degrees (~100 meters)
        5000 // maxGroups = 5000 (cap for large fields)
      )
      const count = result.features.features.length

      // Handle zero-groups case
      if (count === 0) {
        setGenerationError('No rows available for this field')
        setGroupedGeometries(null)
        setGroupCount(null)
        setIsGenerating(false)
        return
      }

      // Check if groups were omitted due to size limits
      if (result.omittedCount && result.omittedCount > 0) {
        setGroupsOmittedWarning(
          `Some groups were omitted due to size limits (${result.omittedCount.toLocaleString()} of ${result.totalCount?.toLocaleString()} omitted). Consider zooming in or refining your selection.`
        )
      } else {
        setGroupsOmittedWarning(null)
      }

      // Store the generated geometries in the job store
      setGroupedGeometries(result.features)
      setGroupCount(count)
      
      // Initialize job store for proper job saving later
      setCurrentFieldId(source.id)
      setIsGenerating(false)
      setGenerationError(null)
      setLiveRegionText(`Generated ${count.toLocaleString()} groups successfully`)
    } catch (err) {
      console.error('Error generating groups:', err)
      setGenerationError('Failed to generate groups. Please try again.')
      setIsGenerating(false)
    }
  }, [selectedRobotModel, field, source.id, setCurrentFieldId, setGroupedGeometries])

  if (isLoading) {
    return (
      <Widget
        size="2x1"
        title="Loading job creation view…"
        aria-label="Loading job creation widgets"
      >
        <p className="text-palette-text-secondary">
          Preparing job creation interface for this field.
        </p>
      </Widget>
    )
  }

  if (isError) {
    return (
      <Widget size="2x1" title="Unable to load job creation view" aria-label="Job creation view unavailable">
        <p className="text-palette-text-secondary">
          Job creation data request failed. Retry shortly{error?.message ? ` (${error.message})` : '.'}
        </p>
      </Widget>
    )
  }

  const fieldName = field?.name || source.id
  const jobCreationHeadingId = useId()

  return (
    <Fragment>
      {/* Visually hidden live region for screen reader announcements */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        role="status"
      >
        {liveRegionText}
      </div>
      
      {/* Main job creation region */}
      <section
        role="region"
        aria-labelledby={jobCreationHeadingId}
        className="contents"
      >
        <h2 id={jobCreationHeadingId} className="sr-only">
          Job Planning for Field {fieldName}
        </h2>
        
      <Widget
        size="2x1"
        variant="card"
        aria-label="Robot selection and group generation"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 grid-rows-2 gap-4 h-full">
          {/* Row 1, Column 1: Robot selector dropdown */}
          <div className="flex items-center justify-center w-full">
            <select
              id={selectId}
              className="block w-full rounded-industrial border border-palette-border bg-palette-surface px-2 py-1 text-xs text-palette-text-primary shadow-sm outline-none transition focus:border-palette-nav-blue focus:ring-1 focus:ring-palette-nav-blue"
              value={selectedRobotModel?.id ?? ''}
              onChange={handleRobotChange}
              title="Select robot model. Robot choice determines row spacing used for grouping."
            >
              <option value="" disabled>
                Select a robot model…
              </option>
              {ROBOT_MODELS.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} ({model.rowSpacing.toLocaleString()} rows)
                </option>
              ))}
            </select>
          </div>

          {/* Column 2 (spans rows 1-2): Geometry display with loading spinner */}
          <div className="row-span-2 md:col-start-2 col-start-1 flex flex-col items-center justify-center gap-3">
            {isGenerating ? (
              <>
                <ArrowPathIcon className="h-8 w-8 text-palette-accent animate-spin" aria-hidden="true" />
                <p className="text-sm text-palette-text-secondary">Generating groups...</p>
              </>
            ) : groupCount !== null ? (
              <>
                <p className="text-sm text-palette-text-secondary">Groups Ready for Selection</p>
                <p className="text-sm font-bold text-palette-text-primary">
                  {groupCount.toLocaleString()} groups available
                </p>
                {groupsOmittedWarning && (
                  <p className="text-[9px] text-amber-600 text-center px-1">
                    {groupsOmittedWarning}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-palette-text-secondary text-center">
                Select a robot model and generate groups to begin selecting passes
              </p>
            )}
          </div>

          {/* Row 2, Column 1: Submit button */}
          <div className="row-start-2 col-start-1 flex flex-col items-center justify-center gap-1 w-full">
            <button
              onClick={handleGenerateGroups}
              disabled={!selectedRobotModel || isGenerating}
              className="w-full bg-palette-accent hover:bg-palette-accent/90 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-2 md:px-2 md:py-1 rounded-industrial text-xs md:text-[10px] font-medium transition-colors"
              aria-label="Generate grouped row geometries for selected robot model"
              title="Compute group polygons for the map based on selected robot model row spacing"
            >
              Generate Groups
            </button>
            {generationError && (
              <p className="text-[9px] text-red-600 text-center px-1">
                {generationError}
              </p>
            )}
          </div>
        </div>
      </Widget>

      {groupCount !== null && (
        <>
          <SelectionCount />
          <ActiveSelection />
          <ControlsWidget source={source} fields={fields} />
          <PassList mapRef={mapRef} source={source} fields={fields} />
        </>
      )}
      </section>
    </Fragment>
  )
}
