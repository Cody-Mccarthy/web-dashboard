import { Fragment, useMemo, type ReactElement } from 'react'
import { MapIcon, ChartBarIcon, ScaleIcon, CheckCircleIcon } from '@heroicons/react/24/outline'

import { Widget } from '@/pages/Dashboard/components/widgets/Widget'
import { type Field } from '@/types/domain/field'

type OverviewViewProps = {
  fields: Field[]
  isLoading: boolean
  isError: boolean
  error: Error | null
}

export function OverviewView({ fields, isLoading, isError, error }: OverviewViewProps): ReactElement {
  const aggregates = useMemo(() => {
    const totalCount = fields.length
    const totalAcres = fields.reduce((sum, field) => {
      const acres = field.size ?? 0
      return sum + acres
    }, 0)
    const activeCount = fields.reduce((count, field) => {
      const isActive = field.fieldInfo?.active ?? field.active ?? false
      return isActive ? count + 1 : count
    }, 0)

    const averageAcres = totalCount > 0 ? totalAcres / totalCount : 0
    return {
      totalCount,
      totalAcres,
      activeCount,
      averageAcres,
    }
  }, [fields])

  if (isLoading) {
    return (
      <Widget size="2x1" title="Loading overview…" aria-label="Loading overview widgets" variant='card'>
        <p className="text-palette-text-secondary">Fetching managed fields data.</p>
      </Widget>
    )
  }

  if (isError) {
    return (
      <Widget
        size="2x1"
        title="Unable to load fields"
        aria-label="Unable to load overview widgets"
        variant='card'
      >
        <p className="text-palette-text-secondary">
          Unable to load fields. Retry shortly{error?.message ? ` (${error.message})` : '.'}
        </p>
      </Widget>
    )
  }

  if (!fields.length) {
    return (
      <Widget size="2x1" title="Overview" aria-label="Overview widgets" variant='card'>
        <p className="text-palette-text-secondary">
          No managed fields available. Add fields to see overview statistics.
        </p>
      </Widget>
    )
  }

  return (
    <Fragment>
      <Widget
        size="1x1"
        variant="card"
        aria-label="Total managed fields"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <MapIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Total Fields
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {aggregates.totalCount.toLocaleString()}
          </p>
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        aria-label="Total acreage across fields"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <ChartBarIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Total Acreage
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {aggregates.totalAcres.toLocaleString(undefined, {
              maximumFractionDigits: 1,
            })}
          </p>
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        aria-label="Average managed field acreage"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <ScaleIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Average Field Size
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {aggregates.averageAcres.toLocaleString(undefined, {
              maximumFractionDigits: 1,
            })}
          </p>
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        aria-label="Active fields this season"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <CheckCircleIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Active Fields
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {aggregates.activeCount.toLocaleString()}
          </p>
        </div>
      </Widget>
    </Fragment>
  )
}

