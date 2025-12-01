import { useMemo, useCallback, useState, type ReactElement } from 'react'

import { Widget } from './Widget'
import {
  useJobStore,
  selectActiveSelection,
  selectActiveSelectionCount,
  selectPassCount,
  selectIsEditingPass,
  selectEditingPassIndex,
  type SaveJobResult,
} from '@/stores/pages/dashboard/job-store'
import { useDashboardStore } from '@/stores/pages/dashboard/dashboard-store'
import { generateConnectedPassGeometry } from '@/lib/map/job-geometry'
import type { Source } from '@/types/domain/source'
import type { Field } from '@/types/domain/field'

interface ControlsWidgetProps {
  source: Source
  fields: Field[]
}

export function ControlsWidget({ source, fields }: ControlsWidgetProps): ReactElement {
  const activeSelection = useJobStore(selectActiveSelection)
  const activeSelectionCount = useJobStore(selectActiveSelectionCount)
  const passCount = useJobStore(selectPassCount)
  const isEditingPass = useJobStore(selectIsEditingPass)
  const editingPassIndex = useJobStore(selectEditingPassIndex)
  const createPass = useJobStore((state) => state.createPass)
  const saveJob = useJobStore((state) => state.saveJob)
  const setCurrentView = useDashboardStore((state) => state.setCurrentView)
  const [controlsError, setControlsError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Extract current field from fields array
  const field = useMemo(
    () => fields.find((f) => f.id === source.id),
    [fields, source.id],
  )

  const handleCreatePass = useCallback(() => {
    setControlsError(null)
    
    if (!field) {
      setControlsError('Field data not found')
      return
    }

    if (!field.treatmentBlocks || field.treatmentBlocks.length === 0) {
      setControlsError('No treatment blocks found for this field')
      return
    }

    if (activeSelection.length === 0) {
      setControlsError('Please select rows on the map first')
      return
    }

    // Generate connected pass geometry
    const result = generateConnectedPassGeometry(activeSelection, field.treatmentBlocks)

    if (!result) {
      setControlsError('Failed to generate pass geometry')
      return
    }

    // Create Pass object
    const pass = {
      type: 'Feature' as const,
      geometry: result.geometry,
      properties: {
        rows: activeSelection,
        ...(result.connections ? { connections: result.connections } : {}),
        ...(result.pendingPoints ? { pendingPoints: result.pendingPoints } : {}),
      },
    }

    // Call createPass (this also clears selection automatically)
    createPass(pass)
    setControlsError(null)
  }, [field, activeSelection, createPass])

  const handleSaveJob = useCallback(() => {
    setControlsError(null)
    setSaveSuccess(false)
    
    const result: SaveJobResult = saveJob()

    if (result.success === false) {
      setControlsError(result.error || 'Failed to save job')
      return
    }

    if (result.success === true) {
      setSaveSuccess(true)
      // Navigate to field view after a short delay to show success message
      setTimeout(() => {
        setCurrentView('field')
      }, 1500)
    }
  }, [saveJob, setCurrentView])

  const isCreatePassDisabled = activeSelectionCount === 0 || !field || !field.treatmentBlocks || field.treatmentBlocks.length === 0 || isEditingPass
  const isSaveJobDisabled = passCount === 0
  const createPassButtonLabel = isEditingPass && editingPassIndex !== null
    ? `Add to Pass ${(editingPassIndex + 1).toLocaleString()}`
    : 'Create Pass'

  return (
    <Widget
      size="2x1"
      variant="card"
      aria-label="Job creation controls"
      title="Controls"
    >
      <div className="flex flex-col gap-3 h-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleCreatePass}
            disabled={isCreatePassDisabled}
            className="bg-palette-accent hover:bg-palette-accent/90 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-2 rounded-industrial text-xs font-medium transition-colors w-full"
            aria-label={isEditingPass ? 'Use Update Pass button in Pass List to complete edit' : 'Create pass from current selection'}
            title={isEditingPass 
              ? `Use Update Pass button in Pass List to complete edit of Pass ${(editingPassIndex ?? 0) + 1}` 
              : 'Create a new pass from the currently selected rows on the map. Requires a selection.'}
          >
            {createPassButtonLabel}
          </button>
          <button
            type="button"
            onClick={handleSaveJob}
            disabled={isSaveJobDisabled}
            className="bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-2 rounded-industrial text-xs font-medium transition-colors w-full"
            aria-label="Save job to local storage"
            title={isSaveJobDisabled 
              ? 'Create at least one pass before saving the job' 
              : 'Save the current job with all created passes to local storage'}
          >
            Save Job
          </button>
        </div>
        {(controlsError || saveSuccess) && (
          <div className="shrink-0">
            {controlsError && (
              <p className="text-[9px] text-red-600 text-center px-1">
                {controlsError}
              </p>
            )}
            {saveSuccess && (
              <p className="text-[9px] text-green-600 text-center px-1">
                Job saved successfully!
              </p>
            )}
          </div>
        )}
      </div>
    </Widget>
  )
}

