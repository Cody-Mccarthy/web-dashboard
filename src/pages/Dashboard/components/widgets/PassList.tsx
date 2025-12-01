import { useMemo, useState, useId, type ReactElement } from 'react'
import type React from 'react'
import type { Map as MapboxMap } from 'mapbox-gl'
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ListBulletIcon,
  PencilSquareIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'

import { Widget } from './Widget'
import {
  useJobStore,
  selectEditingPassIndex,
  selectIsEditingPass,
  selectPassCount,
  selectPasses,
  selectEditingPass,
} from '@/stores/pages/dashboard/job-store'
import { calculatePolygonArea, calculateBounds } from '@/lib/map/geometry'
import { generateConnectedPassGeometry } from '@/lib/map/job-geometry'
import { useZoomToBounds } from '@/hooks/useZoomToBounds'
import type { Pass } from '@/types/domain/job'
import type { GeoFeature, GeneralGeometry } from '@/types/api/fields'
import type { Field } from '@/types/domain/field'

interface PassListProps {
  mapRef?: React.RefObject<MapboxMap | null>
  source?: { id: string }
  fields?: Field[]
}

export function PassList({ mapRef, source, fields }: PassListProps): ReactElement {
  const passes = useJobStore(selectPasses)
  const passCount = useJobStore(selectPassCount)
  const editingPassIndex = useJobStore(selectEditingPassIndex)
  const isEditingPass = useJobStore(selectIsEditingPass)
  const editingPass = useJobStore(selectEditingPass)
  const activeSelection = useJobStore((state) => state.activeSelection)

  const deletePass = useJobStore((state) => state.deletePass)
  const reorderPasses = useJobStore((state) => state.reorderPasses)
  const setEditingPassIndex = useJobStore((state) => state.setEditingPassIndex)
  const updatePass = useJobStore((state) => state.updatePass)
  const [updateError, setUpdateError] = useState<string | null>(null)

  // Calculate bounds for editing pass and zoom to it
  const editingPassBounds = useMemo(() => {
    if (!editingPass || !editingPass.geometry) {
      return null
    }

    if (editingPass.geometry.type === 'Polygon') {
      return calculateBounds(editingPass.geometry)
    }

    if (editingPass.geometry.type === 'MultiPolygon') {
      // Calculate bounds from all polygons
      let minLon = Infinity
      let minLat = Infinity
      let maxLon = -Infinity
      let maxLat = -Infinity

      for (const polygon of editingPass.geometry.coordinates) {
        for (const ring of polygon) {
          for (const [lon, lat] of ring) {
            if (Number.isFinite(lon) && Number.isFinite(lat)) {
              minLon = Math.min(minLon, lon)
              minLat = Math.min(minLat, lat)
              maxLon = Math.max(maxLon, lon)
              maxLat = Math.max(maxLat, lat)
            }
          }
        }
      }

      if (minLon === Infinity || minLat === Infinity || maxLon === -Infinity || maxLat === -Infinity) {
        return null
      }

      if (minLon >= maxLon || minLat >= maxLat) {
        return null
      }

      return [minLon, minLat, maxLon, maxLat] as [number, number, number, number]
    }

    if (editingPass.geometry.type === 'MultiLineString') {
      // Calculate bounds from all line segments
      let minLon = Infinity
      let minLat = Infinity
      let maxLon = -Infinity
      let maxLat = -Infinity

      for (const lineString of editingPass.geometry.coordinates) {
        for (const [lon, lat] of lineString) {
          if (Number.isFinite(lon) && Number.isFinite(lat)) {
            minLon = Math.min(minLon, lon)
            minLat = Math.min(minLat, lat)
            maxLon = Math.max(maxLon, lon)
            maxLat = Math.max(maxLat, lat)
          }
        }
      }

      if (minLon === Infinity || minLat === Infinity || maxLon === -Infinity || maxLat === -Infinity) {
        return null
      }

      if (minLon >= maxLon || minLat >= maxLat) {
        return null
      }

      return [minLon, minLat, maxLon, maxLat] as [number, number, number, number]
    }

    return null
  }, [editingPass])

  useZoomToBounds(mapRef ?? { current: null }, editingPassBounds, {
    enabled: isEditingPass && editingPassBounds !== null,
    fly: true,
    padding: 40,
  })

  const handleDelete = (index: number) => {
    const passNumber = index + 1
    const confirmed = window.confirm(
      `Delete Pass ${passNumber}? This action cannot be undone.`,
    )
    if (!confirmed) return
    deletePass(index)
  }

  const handleMove = (fromIndex: number, toIndex: number) => {
    reorderPasses(fromIndex, toIndex)
  }

  const handleEdit = (index: number) => {
    if (editingPassIndex === index) {
      setEditingPassIndex(null)
    } else {
      setEditingPassIndex(index)
    }
  }

  const handleUpdatePass = () => {
    setUpdateError(null)
    
    if (editingPassIndex === null || !source || !fields) {
      return
    }

    const field = fields.find((f) => f.id === source.id)
    if (!field || !field.treatmentBlocks || field.treatmentBlocks.length === 0) {
      setUpdateError('Field data not found')
      return
    }

    if (activeSelection.length === 0) {
      setUpdateError('Please select rows to update the pass')
      return
    }

    // Generate connected pass geometry
    const result = generateConnectedPassGeometry(activeSelection, field.treatmentBlocks)

    if (!result) {
      setUpdateError('Failed to generate pass geometry')
      return
    }

    // Create updated Pass object
    const updatedPass: Pass = {
      type: 'Feature',
      geometry: result.geometry,
      properties: {
        rows: activeSelection,
        ...(result.connections ? { connections: result.connections } : {}),
        ...(result.pendingPoints ? { pendingPoints: result.pendingPoints } : {}),
      },
    }

    // Update the pass and exit edit mode
    updatePass(editingPassIndex, updatedPass)
    setEditingPassIndex(null)
    setUpdateError(null)
  }

  /**
   * Calculates the total acreage for a pass geometry.
   * Handles Polygon (single area) and MultiPolygon (sum of all polygons).
   * MultiLineString passes don't contribute to acreage as they represent paths.
   */
  function calculatePassAcres(geometry: GeneralGeometry): number {
    if (geometry.type === 'Polygon') {
      return calculatePolygonArea(geometry)
    } else if (geometry.type === 'MultiPolygon') {
      return geometry.coordinates.reduce((total, polyCoords) => {
        return total + calculatePolygonArea({ type: 'Polygon', coordinates: polyCoords })
      }, 0)
    }
    // MultiLineString and other types don't contribute to acreage
    return 0
  }

  // Memoize acres calculations for each pass
  const passAcres = useMemo(() => {
    return passes.map((pass) => {
      if (!pass.geometry) {
        return null
      }
      const acres = calculatePassAcres(pass.geometry)
      return acres > 0 ? acres : null
    })
  }, [passes])

  const hasPasses = passCount > 0

  const passListDescriptionId = useId()

  return (
    <Widget
      size="2x2"
      variant="card"
      aria-label="Pass list"
      aria-describedby={passListDescriptionId}
      title="Pass List"
      className="flex h-full flex-col overflow-hidden"
    >
      <p id={passListDescriptionId} className="sr-only">
        List of created passes. Use the edit, move up, move down, and delete buttons to manage passes. Edit a pass by clicking the edit button, then select rows on the map and click Update Pass.
      </p>
      <div className="mb-2 flex items-center justify-between text-[11px] text-palette-text-secondary">
        <div className="inline-flex items-center gap-1">
          <ListBulletIcon
            className="h-3.5 w-3.5 text-palette-text-secondary"
            aria-hidden="true"
          />
          <span className="uppercase tracking-wide">
            Passes ({passCount.toLocaleString()})
          </span>
        </div>
      </div>

      {!hasPasses ? (
        <div className="flex flex-1 items-center justify-center px-2 text-center">
          <p className="text-xs text-palette-text-secondary">
            No passes created yet. Select rows on the map and click &quot;Create
            Pass&quot;.
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ul className="flex flex-col gap-1.5">
            {passes.map((pass: Pass, index: number) => {
              const passNumber = index + 1
              const rowCount = pass.properties?.rows?.length ?? 0
              const acres = passAcres[index]

              const isFirst = index === 0
              const isLast = index === passes.length - 1
              const isEditingThisPass = isEditingPass && editingPassIndex === index

              const itemBaseClassName =
                'flex items-center justify-between gap-2 rounded-industrial border px-2 py-1.5 text-xs text-palette-text-primary shadow-xs transition-colors'
              const itemStateClassName = isEditingThisPass
                ? 'border-amber-400 bg-amber-50'
                : 'border-palette-border bg-palette-surface/60 hover:bg-palette-surface/80'

              const editButtonBaseClassName =
                'inline-flex h-6 w-6 items-center justify-center rounded-industrial border bg-palette-button-bg text-palette-text-secondary transition hover:bg-palette-button-hover disabled:cursor-not-allowed disabled:opacity-50'
              const editButtonStateClassName = isEditingThisPass
                ? 'border-amber-400 bg-amber-50 text-amber-700'
                : 'border-palette-border'

              return (
                <li
                  key={index}
                  className={`${itemBaseClassName} ${itemStateClassName}`}
                >
                  <div className="flex flex-col">
                    <span className="flex items-center gap-1 font-semibold">
                      <span>Pass {passNumber.toLocaleString()}</span>
                      {isEditingThisPass && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-700">
                          Editing
                        </span>
                      )}
                      {pass.properties?.pendingPoints && pass.properties.pendingPoints.length > 0 && (
                        <span className="text-[9px] text-amber-600">
                          ⚠ {pass.properties.pendingPoints.length} pending
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-palette-text-secondary">
                      {rowCount.toLocaleString()} row
                      {rowCount === 1 ? '' : 's'}
                      {acres !== null && acres !== undefined && ` • ${acres.toFixed(2)} acres`}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move pass ${passNumber} up`}
                      disabled={isFirst}
                      onClick={() => handleMove(index, index - 1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-industrial border border-palette-border bg-palette-button-bg text-palette-text-secondary transition hover:bg-palette-button-hover disabled:cursor-not-allowed disabled:opacity-50"
                      title="Move pass up"
                    >
                      <ChevronUpIcon className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move pass ${passNumber} down`}
                      disabled={isLast}
                      onClick={() => handleMove(index, index + 1)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-industrial border border-palette-border bg-palette-button-bg text-palette-text-secondary transition hover:bg-palette-button-hover disabled:cursor-not-allowed disabled:opacity-50"
                      title="Move pass down"
                    >
                      <ChevronDownIcon
                        className="h-3 w-3"
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      aria-label={
                        isEditingThisPass
                          ? `Stop editing pass ${passNumber}`
                          : `Edit pass ${passNumber}`
                      }
                      onClick={() => handleEdit(index)}
                      className={`${editButtonBaseClassName} ${editButtonStateClassName}`}
                      title={isEditingThisPass ? "Stop editing pass" : "Edit pass"}
                    >
                      <PencilSquareIcon className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete pass ${passNumber}`}
                      onClick={() => handleDelete(index)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-industrial border border-palette-border bg-palette-button-bg text-palette-text-secondary transition hover:bg-palette-button-hover disabled:cursor-not-allowed disabled:opacity-50"
                      title="Delete pass"
                    >
                      <TrashIcon className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {isEditingPass && (
        <div className="mt-3 pt-3 border-t border-palette-border">
          <button
            type="button"
            onClick={handleUpdatePass}
            className="w-full bg-amber-500 hover:bg-amber-600 text-white px-3 py-2 rounded-industrial text-xs font-medium transition-colors"
            aria-label="Update pass with current selection"
            title="Update the pass with the currently selected rows on the map"
          >
            Update Pass
          </button>
          {updateError && (
            <p className="text-[9px] text-red-600 text-center px-1 mt-1">
              {updateError}
            </p>
          )}
        </div>
      )}
    </Widget>
  )
}

