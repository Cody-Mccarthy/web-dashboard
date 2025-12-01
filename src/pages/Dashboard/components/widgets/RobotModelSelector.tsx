import { useId, type ReactElement } from 'react'

import { Widget } from './Widget'
import {
  useJobStore,
  selectRobotModel,
} from '@/stores/pages/dashboard/job-store'
import { ROBOT_MODELS } from '@/types/domain/job'

export function RobotModelSelector(): ReactElement {
  const selectId = useId()

  const selectedModel = useJobStore(selectRobotModel)
  const setRobotModel = useJobStore((state) => state.setRobotModel)

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value
    if (!value) {
      setRobotModel(null)
      return
    }

    const nextModel =
      ROBOT_MODELS.find((model) => model.id === value) ?? null
    setRobotModel(nextModel)
  }

  return (
    <Widget
      size="1x1"
      variant="card"
      aria-label="Robot model selector"
      title="Robot Model"
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <p className="text-xs text-palette-text-secondary">
            Choose the robot model and configured row spacing.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor={selectId}
          className="text-[11px] font-medium text-palette-text-primary"
        >
          Robot model
        </label>
        <select
          id={selectId}
          className="mt-0.5 block w-full rounded-industrial border border-palette-border bg-palette-surface px-2 py-1 text-xs text-palette-text-primary shadow-sm outline-none transition focus:border-palette-nav-blue focus:ring-1 focus:ring-palette-nav-blue"
          value={selectedModel?.id ?? ''}
          onChange={handleChange}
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

      <div className="mt-1 text-xs text-palette-text-secondary">
        {selectedModel ? (
          <p>
            Row spacing:{' '}
            <span className="font-medium text-palette-text-primary">
              {selectedModel.rowSpacing.toLocaleString()} rows per pass
            </span>
          </p>
        ) : (
          <p>Select a model to see its row spacing.</p>
        )}
      </div>
    </Widget>
  )
}


