import { Widget } from '@/pages/Dashboard/components/widgets'
import { useDashboardStore, selectDetailedField } from '@/stores/pages/dashboard'
import type { Source } from '@/types/domain/source'

interface FieldInfoWidgetProps {
  source: Source
  className?: string
}

function formatDate(dateString: string): string {
  if (!dateString) {
    return 'Not set'
  }
  try {
    const date = new Date(dateString)
    if (isNaN(date.getTime())) {
      return 'Invalid date'
    }
    return date.toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    })
  } catch {
    return 'Invalid date'
  }
}

export function FieldInfoWidget({ source, className }: FieldInfoWidgetProps) {
  const detailedField = useDashboardStore(selectDetailedField)
  
  // Check if detailed field is available and matches the selected source
  const field = detailedField && detailedField.id === source.id ? detailedField : null
  const fieldInfo = field?.fieldInfo

  if (!field || !fieldInfo) {
    return (
      <Widget size="1x2" className={className} aria-label="Field information summary">
        <div className="flex items-center justify-center h-full text-palette-secondary text-sm">
          {detailedField === null
            ? 'Loading field information...'
            : detailedField.id !== source.id
            ? 'Field details not loaded yet'
            : 'Field details are incomplete'}
        </div>
      </Widget>
    )
  }

  const lastEdit = fieldInfo.edits.length > 0 ? fieldInfo.edits[fieldInfo.edits.length - 1] : null

  return (
    <Widget size="1x2" className={className} aria-label="Field information summary">
      <div className="flex flex-col gap-3 h-full overflow-y-auto">
        {/* Header Section */}
        <div>
          <h3 className="text-sm font-semibold text-palette-primary truncate">
            {fieldInfo.field_name}
          </h3>
          <div className="mt-1">
            {fieldInfo.active ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                Active
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">
                Inactive
              </span>
            )}
          </div>
        </div>

        {/* Key Information Section */}
        <dl className="space-y-1.5">
          <div>
            <dt className="text-xs font-medium text-palette-secondary">Company</dt>
            <dd className="text-sm text-palette-primary truncate">{fieldInfo.company}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-palette-secondary">Season/Year</dt>
            <dd className="text-sm text-palette-primary truncate">
              {fieldInfo.season || 'N/A'} {fieldInfo.year || ''}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-palette-secondary">Size</dt>
            <dd className="text-sm text-palette-primary truncate">
              {typeof fieldInfo.size === 'number' && isFinite(fieldInfo.size)
                ? fieldInfo.size.toFixed(1)
                : field.fieldMetadata?.field_acres
                ? typeof field.fieldMetadata.field_acres === 'number' && isFinite(field.fieldMetadata.field_acres)
                  ? field.fieldMetadata.field_acres.toFixed(1)
                  : 'N/A'
                : 'N/A'}{' '}
              acres
              {typeof fieldInfo.size === 'number' &&
                field.fieldMetadata?.field_acres !== undefined &&
                Math.abs(fieldInfo.size - Number(field.fieldMetadata.field_acres)) > 0.01 && (
                  <span className="text-xs text-palette-secondary ml-1">
                    (metadata: {typeof field.fieldMetadata.field_acres === 'number' && isFinite(field.fieldMetadata.field_acres)
                      ? field.fieldMetadata.field_acres.toFixed(1)
                      : 'N/A'})
                  </span>
                )}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-palette-secondary">Planting Date</dt>
            <dd className="text-sm text-palette-primary truncate">
              {formatDate(fieldInfo.planting_date)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-palette-secondary">Treatment Start</dt>
            <dd className="text-sm text-palette-primary truncate">
              {formatDate(fieldInfo.treatment_start_date)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-palette-secondary">Treatment End</dt>
            <dd className="text-sm text-palette-primary truncate">
              {formatDate(fieldInfo.treatment_end_date)}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-palette-secondary">Total Passes</dt>
            <dd className="text-sm text-palette-primary truncate">
              {fieldInfo.total_passes !== undefined && fieldInfo.total_passes !== null
                ? String(fieldInfo.total_passes)
                : 'N/A'}
            </dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-palette-secondary">Treatments/Cycle</dt>
            <dd className="text-sm text-palette-primary truncate">
              {fieldInfo.treatments_per_cycle !== undefined && fieldInfo.treatments_per_cycle !== null
                ? String(fieldInfo.treatments_per_cycle)
                : 'N/A'}
            </dd>
          </div>

          {fieldInfo.practice && (
            <div>
              <dt className="text-xs font-medium text-palette-secondary">Practice</dt>
              <dd className="text-sm text-palette-primary truncate">{fieldInfo.practice}</dd>
            </div>
          )}

          {fieldInfo.variety && (
            <div>
              <dt className="text-xs font-medium text-palette-secondary">Variety</dt>
              <dd className="text-sm text-palette-primary truncate">{fieldInfo.variety}</dd>
            </div>
          )}
        </dl>

        {/* Edit History Summary */}
        {lastEdit && (
          <div className="border-t border-palette-border pt-2 mt-2">
            <dl className="space-y-1.5">
              <div>
                <dt className="text-xs font-medium text-palette-secondary">Last Edit</dt>
                <dd className="text-sm text-palette-primary truncate">
                  {formatDate(lastEdit.date)}
                </dd>
                {lastEdit.key && (
                  <dd className="text-xs text-palette-secondary truncate mt-0.5">
                    {lastEdit.key}
                  </dd>
                )}
              </div>
            </dl>
          </div>
        )}

        {!lastEdit && (
          <div className="border-t border-palette-border pt-2 mt-2">
            <div className="text-xs text-palette-secondary">No edit history</div>
          </div>
        )}
      </div>
    </Widget>
  )
}


