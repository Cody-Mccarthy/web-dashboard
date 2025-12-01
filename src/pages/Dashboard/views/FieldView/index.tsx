import { Fragment, useMemo, type ReactElement } from 'react'
import { InformationCircleIcon, CalendarIcon, ArrowPathIcon, CubeIcon, ChartBarIcon, ClipboardDocumentListIcon } from '@heroicons/react/24/outline'

import { Widget } from '@/pages/Dashboard/components/widgets/Widget'
import { getBlockColor } from '@/pages/Dashboard/utils/colors'
import { calculatePolygonArea } from '@/lib/map/geometry'
import { useDashboardStore, selectSelectedBlockId, selectDetailedField } from '@/stores/pages/dashboard'
import type { Source } from '@/types/domain/source'


type FieldViewProps = {
  source: Source
  fields: Source[]
  isLoading: boolean
  isError: boolean
  error: Error | null
}

function formatDate(dateString?: string | null): string {
  if (!dateString) {
    return 'Not set'
  }

  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) {
    return 'Invalid date'
  }

  return date.toLocaleDateString('en-US', {
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  })
}

export function FieldView({ source, fields, isLoading, isError, error }: FieldViewProps): ReactElement {
  const detailedField = useDashboardStore(selectDetailedField)
  
  // Use detailedField if available and matches the selected source, otherwise fall back to lightweight source
  const field = useMemo(() => {
    if (detailedField && detailedField.id === source.id) {
      return detailedField
    }
    // Fall back to lightweight source if detailed field not yet loaded
    return source
  }, [detailedField, source])

  const selectedBlockId = useDashboardStore(selectSelectedBlockId)
  const setSelectedBlockId = useDashboardStore((state) => state.setSelectedBlockId)
  const setCurrentView = useDashboardStore((state) => state.setCurrentView)

  const treatmentAggregates = useMemo(() => {
    // Prefer treatmentBlocks from detailedField if available
    const blocks = detailedField?.treatmentBlocks ?? field?.treatmentBlocks
    
    if (!blocks || blocks.length === 0) {
      return {
        blockCount: 0,
        totalArea: 0,
      }
    }

    const blockCount = blocks.length
    const totalArea = blocks.reduce((sum, block) => {
      const area =
        (typeof block.block_boundary.properties?.area === 'number' && block.block_boundary.properties.area) ||
        (typeof block.block_boundary.properties?.block_area === 'number' && block.block_boundary.properties.block_area) ||
        0
      return sum + area
    }, 0)

    return {
      blockCount,
      totalArea,
    }
  }, [detailedField, field])

  if (isLoading) {
    return (
      <Widget
        size="2x1"
        title="Loading field details…"
        aria-label="Loading field widgets"
      >
        <p className="text-palette-text-secondary">
          Gathering the latest information for this field.
        </p>
      </Widget>
    )
  }

  if (isError) {
    return (
      <Widget size="2x1" title="Unable to load field details" aria-label="Field widgets unavailable">
        <p className="text-palette-text-secondary">
          Field data request failed. Retry shortly{error?.message ? ` (${error.message})` : '.'}
        </p>
      </Widget>
    )
  }

  if (!field) {
    return (
      <Widget size="2x1" title="Field details unavailable" aria-label="Field missing data">
        <p className="text-palette-text-secondary">
          Field data was not found. Select another field or refresh the list.
        </p>
      </Widget>
    )
  }

  // Use detailedField data when available, fall back to lightweight field
  const fieldInfo = detailedField?.fieldInfo ?? (field as any).fieldInfo
  const fieldMetadata = detailedField?.fieldMetadata ?? (field as any).fieldMetadata
  const acres = detailedField?.size ?? field.size ?? 0
  const plantingDate = formatDate(fieldInfo?.planting_date)
  const treatmentStartDate = formatDate(fieldInfo?.treatment_start_date)

  const fieldVariety = fieldInfo?.variety
  const fieldPractice = fieldInfo?.practice

  const isActive = fieldInfo?.active ?? field.active ?? false

  const blockSummary =
    treatmentAggregates.blockCount === 0
      ? 'No treatment blocks defined yet'
      : `${treatmentAggregates.blockCount.toLocaleString()} blocks covering ${treatmentAggregates.totalArea.toLocaleString(
          undefined,
          { maximumFractionDigits: 1 },
        )} acres`

  return (
    <Fragment>
      <Widget
        size="2x1"
        aria-label={`${field.name ?? 'Selected field'} summary`}
        className="flex flex-col gap-2"
      >
        {/* YEAR - SEASON - COMPANY - FIELD_NAME */}
        <p className="text-palette-text-primary text-lg font-semibold">
          {[fieldInfo?.year, fieldInfo?.season, fieldInfo?.company, fieldInfo?.field_name]
            .filter(Boolean)
            .join('-')}
        </p>
        
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-4 w-full">
          {/* Active Status */}
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${isActive ? 'bg-palette-eco-green' : 'bg-palette-text-muted'}`}
              aria-hidden="true"
            />
            <span className="text-xs text-palette-text-secondary">
              {isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          
          {/* Field Variety */}
          {fieldVariety && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-palette-text-secondary">
                Variety: <span className="text-palette-text-primary font-medium">{fieldVariety}</span>
              </span>
            </div>
          )}
          
          {/* Field Practice */}
          {fieldPractice && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-palette-text-secondary">
                Practice: <span className="text-palette-text-primary font-medium">{fieldPractice}</span>
              </span>
            </div>
          )}
          
          {/* Treatment Start Date */}
          {'treatment_start_date' in (fieldInfo || {}) && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-palette-text-secondary">
                Start: <span className="text-palette-text-primary font-medium">
                  {treatmentStartDate !== 'Not set' && treatmentStartDate !== 'Invalid date' ? treatmentStartDate : 'N/A'}
                </span>
              </span>
            </div>
          )}
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        aria-label="Total acres statistic"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <ChartBarIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Total Acres
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {acres.toLocaleString(undefined, { maximumFractionDigits: 1 })}
          </p>
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        aria-label="Planting date statistic"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <CalendarIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Planting Date
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {plantingDate === 'Not set' ? 'TBD' : plantingDate}
          </p>
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        aria-label="Total passes statistic"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <ArrowPathIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Total Passes
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {fieldInfo?.total_passes != null
              ? fieldInfo.total_passes.toLocaleString()
              : '—'}
          </p>
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        aria-label="Treatments per cycle statistic"
        className="flex flex-col h-full"
      >
        <div className="h-10 flex items-center gap-1.5">
          <ArrowPathIcon className="h-3 w-3 text-palette-text-secondary shrink-0" aria-hidden="true" />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            Treatments / Cycle
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-lg font-bold text-white">
            {fieldInfo?.treatments_per_cycle != null
              ? fieldInfo.treatments_per_cycle.toLocaleString()
              : '—'}
          </p>
        </div>
      </Widget>

      <Widget
        size="1x1"
        variant="card"
        role="button"
        aria-label="Navigate to job scheduling"
        onClick={() => setCurrentView('jobCreation')}
        className="flex flex-col h-full cursor-pointer transition-all hover:border-palette-accent hover:shadow-md"
      >
        <div className="h-10 flex items-center gap-1.5">
          <ClipboardDocumentListIcon
            className="h-3 w-3 text-palette-text-secondary shrink-0"
            aria-hidden="true"
          />
          <span className="text-[10px] uppercase tracking-wide text-palette-text-secondary font-semibold">
            JOB SCHEDULING
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm font-medium text-palette-text-muted">
            Coming Soon
          </p>
        </div>
      </Widget>

      <Widget
        size="2x1"
        title="Treatment Blocks"
        aria-label="Treatment blocks legend"
        variant="card"
        className="flex flex-col h-full overflow-hidden"
      >
        <div className="flex flex-col h-full min-h-0">
          {/* Summary */}
          <div className="flex items-center gap-2 mb-2">
            <CubeIcon className="h-4 w-4 text-palette-text-secondary shrink-0" aria-hidden="true" />
            <p className="text-xs text-palette-text-secondary">{blockSummary}</p>
          </div>
          
          {/* Legend Grid */}
          {(detailedField?.treatmentBlocks ?? field.treatmentBlocks)?.length ? (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
              <div className="grid grid-cols-3 gap-1">
                {(detailedField?.treatmentBlocks ?? field.treatmentBlocks ?? []).map((block) => {
                  const blockName = block.block_boundary.properties?.name ?? `Block ${block.block_id}`
                  const blockColor = getBlockColor(block.block_id)
                  
                  // Try to get area from properties first, otherwise calculate from geometry
                  let area =
                    (typeof block.block_boundary.properties?.area === 'number' && block.block_boundary.properties.area) ||
                    (typeof block.block_boundary.properties?.block_area === 'number' && block.block_boundary.properties.block_area) ||
                    null
                  
                  // Calculate from geometry if not in properties
                  if (area == null && block.block_boundary.geometry?.type === 'Polygon') {
                    area = calculatePolygonArea(block.block_boundary.geometry)
                  }
                  
                  const formattedArea = area != null && area > 0
                    ? `${area.toLocaleString(undefined, { maximumFractionDigits: 1 })} ac`
                    : 'N/A'
                  
                  const isSelected = selectedBlockId === block.block_id

                  return (
                    <button
                      key={block.block_id}
                      type="button"
                      onClick={() => setSelectedBlockId(isSelected ? null : block.block_id)}
                      className={`flex items-center gap-1 px-1 py-0.5 h-7 rounded-industrial transition-all cursor-pointer text-left w-full border ${
                        isSelected
                          ? 'border-palette-nav-blue bg-palette-surface/10 shadow-sm'
                          : 'border-palette-border/40 hover:border-palette-border hover:bg-palette-surface/5'
                      }`}
                      aria-label={`${blockName}, ${formattedArea}. ${isSelected ? 'Selected' : 'Click to select and zoom to block'}`}
                      aria-pressed={isSelected}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: blockColor }}
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-[9px] font-medium text-palette-text-primary truncate leading-tight" title={blockName}>
                          {blockName}
                        </span>
                        <span className="text-[8px] text-palette-text-secondary leading-tight whitespace-nowrap">
                          {formattedArea}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-sm text-palette-text-secondary text-center">
                Define treatment blocks to compare applications within this field.
              </p>
            </div>
          )}
        </div>
      </Widget>

      <Widget
        size="2x2"
        aria-label="Field geometry visualization placeholder"
        variant='card'
      >
        <div className="flex h-full items-center justify-center px-4 text-center">
         
        </div>
      </Widget>
    </Fragment>
  )
}

