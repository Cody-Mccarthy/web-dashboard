import type { ReactElement } from 'react'
import { CheckCircleIcon } from '@heroicons/react/24/outline'

import { Widget } from './Widget'
import {
  useJobStore,
  selectActiveSelectionCount,
} from '@/stores/pages/dashboard/job-store'

export function SelectionCount(): ReactElement {
  const count = useJobStore(selectActiveSelectionCount)

  const countTextClassName = count > 0
    ? 'text-lg font-bold text-white'
    : 'text-lg font-bold text-palette-text-muted'

  return (
    <Widget
      size="1x1"
      variant="card"
      aria-label="Selected groups count"
      className="flex flex-col h-full"
    >
      <div className="h-10 flex items-center gap-1.5">
        <CheckCircleIcon
          className="h-3 w-3 text-palette-text-secondary shrink-0"
          aria-hidden="true"
        />
        <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
          Selection Count
        </span>
      </div>
      <div className="flex-1 flex items-center justify-center">
        <p
          className={countTextClassName}
          aria-live="polite"
        >
          {count.toLocaleString()}
        </p>
      </div>
    </Widget>
  )
}

