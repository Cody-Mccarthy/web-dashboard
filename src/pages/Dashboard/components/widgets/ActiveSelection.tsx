import type { ReactElement } from 'react'
import { CheckCircleIcon } from '@heroicons/react/24/outline'

import { Widget } from './Widget'
import {
  useJobStore,
  selectActiveSelection,
  selectEditingPassIndex,
  selectIsEditingPass,
  selectEditingPass,
} from '@/stores/pages/dashboard/job-store'

export function ActiveSelection(): ReactElement {
  const activeSelection = useJobStore(selectActiveSelection)
  const editingPassIndex = useJobStore(selectEditingPassIndex)
  const isEditingPass = useJobStore(selectIsEditingPass)
  const editingPass = useJobStore(selectEditingPass)
  const setEditingPassIndex = useJobStore((state) => state.setEditingPassIndex)
  const clearSelection = useJobStore((state) => state.clearSelection)

  const count = activeSelection.length
  const hasSelection = count > 0

  const widgetBorderClassName = isEditingPass
    ? 'border-amber-400 animate-pulse'
    : hasSelection
      ? 'border-palette-accent animate-pulse'
      : ''

  const handleExitEditMode = () => {
    setEditingPassIndex(null)
  }

  const handleClearSelection = () => {
    clearSelection()
  }

  return (
    <Widget
      size="1x1"
      variant="card"
      aria-label="Active row selection count"
      className={`flex flex-col h-full ${widgetBorderClassName}`}
    >
      <div className="h-10 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <CheckCircleIcon
            className="h-3 w-3 text-palette-text-secondary shrink-0"
            aria-hidden="true"
          />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Active Selection
          </span>
          {isEditingPass && editingPassIndex !== null && (
            <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700">
              Editing Pass {(editingPassIndex + 1).toLocaleString()}
            </span>
          )}
          {isEditingPass && editingPass?.properties?.pendingPoints && editingPass.properties.pendingPoints.length > 0 && (
            <span className="ml-1 text-[9px] text-amber-600">
              Pending points: {editingPass.properties.pendingPoints.length}
            </span>
          )}
        </div>
        {isEditingPass && (
          <button
            type="button"
            onClick={handleExitEditMode}
            className="rounded-industrial border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700 hover:bg-amber-100"
          >
            Done
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <p className="text-lg font-bold text-white">
          {count.toLocaleString()}
        </p>
        
        <button
          type="button"
          onClick={handleClearSelection}
          disabled={!hasSelection}
          className="bg-palette-accent hover:bg-palette-accent/90 disabled:opacity-50 disabled:cursor-not-allowed text-white px-2 py-1 rounded-industrial text-[10px] font-medium transition-colors"
          aria-label="Clear selection"
        >
          Clear Selection
        </button>
      </div>
    </Widget>
  )
}



