import { useRef, useState, useMemo, useEffect, useCallback } from 'react'
import { useClickOutside } from '@/hooks/useClickOutside'
import { type FieldSelectorProps } from './FieldSelector.types'
import { useFieldListQuery } from '@/services/fields/fields.queries'
import { type Source } from '@/types/domain/source'
import { type MinimalSource } from '@/types/domain/source'
import { MapIcon } from '@heroicons/react/24/outline'
export type { Source } from '@/types/domain/source'

/**
 * Formats a field name by concatenating year-season-company-field_name
 * Falls back to the field's name property if fieldInfo is not available
 * 
 * Works with both MinimalSource (lightweight list) and Field (full data with zones).
 */
function formatFieldName(field: Source | MinimalSource): string {
  const fieldWithInfo = field as { fieldInfo?: { year?: string; season?: string; company?: string; field_name?: string } }
  if (fieldWithInfo.fieldInfo) {
    const { year, season, company, field_name } = fieldWithInfo.fieldInfo
    return `${year}-${season}-${company}-${field_name}`
  }
  return field.name
}

/**
 * FieldSelector component for selecting fields in the dashboard.
 * 
 * Uses lightweight field list (no zones) for better performance. Full field details
 * (with zones) are loaded on-demand when a field is selected via `useFieldDetailsQuery()`.
 */
export function FieldSelector({ selectedSource, onSourceChange }: FieldSelectorProps) {
  const {
    data: fieldList = [],
    isLoading: fieldsLoading,
    isFetching: fieldsFetching,
    isSuccess: fieldsSuccess,
    error: fieldsError,
  } = useFieldListQuery()
  const [isOpen, setIsOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
  const unavailableStableCountRef = useRef(0)

  const loading = fieldsLoading
  const error = fieldsError?.message || null

  // Maintain MinimalSource objects (lightweight list without zones)
  const sources: MinimalSource[] = useMemo(() => {
    if (fieldList.length === 0) {
      return []
    }

    const sortedFields = [...fieldList]
    sortedFields.sort((a, b) => a.name.localeCompare(b.name))

    return sortedFields
  }, [fieldList])

  // Edge case: Selected field not present in current fields list
  const selectedSourceUnavailable = useMemo(() => {
    if (!selectedSource || loading) return false
    return !fieldList.some(field => field.id === selectedSource.id)
  }, [selectedSource, fieldList, loading])

  // Automatically clear selection when selected source is unavailable and loading is complete
  // Use debounce to prevent flicker on slow networks
  useEffect(() => {
    // Reset stability counter whenever loading resumes, data is refetching, or selection is back in sync.
    if (!selectedSource || fieldsLoading || fieldsFetching || !selectedSourceUnavailable) {
      unavailableStableCountRef.current = 0
      return
    }

    if (!fieldsSuccess) {
      return
    }

    unavailableStableCountRef.current += 1
    const stabilityThreshold = 2

    const timeoutId = setTimeout(() => {
      const isStableUnavailable =
        unavailableStableCountRef.current >= stabilityThreshold &&
        selectedSourceUnavailable &&
        !fieldsFetching

      if (isStableUnavailable) {
        onSourceChange(null)
      }
    }, 800) // Allow additional time for transient API hiccups before clearing

    return () => {
      clearTimeout(timeoutId)
    }
  }, [
    fieldsFetching,
    fieldsLoading,
    fieldsSuccess,
    selectedSource,
    selectedSourceUnavailable,
    onSourceChange,
  ])

  const closeDropdown = useCallback(() => {
    setIsOpen(false)
    setHighlightedIndex(-1)
    // Restore focus to button after closing
    buttonRef.current?.focus()
  }, [])
  
  const handleSourceSelect = useCallback((source: Source | null, index?: number) => {
    onSourceChange(source)
    setIsOpen(false)
    setHighlightedIndex(-1)
    // Restore focus to button after closing
    buttonRef.current?.focus()
  }, [onSourceChange])
  
  const toggleDropdown = useCallback(() => {
    setIsOpen(prev => {
      const newOpen = !prev
      if (newOpen) {
        // Reset highlighted index when opening
        setHighlightedIndex(selectedSource ? sources.findIndex(s => s.id === selectedSource.id) : -1)
      } else {
        setHighlightedIndex(-1)
      }
      return newOpen
    })
  }, [selectedSource, sources])

  const selectorRef = useRef<HTMLDivElement>(null)

  useClickOutside(selectorRef, closeDropdown, isOpen)

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeDropdown()
        return
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        const options = [null, ...sources]
        setHighlightedIndex(prev => {
          const next = prev < options.length - 1 ? prev + 1 : prev
          // Scroll into view if needed
          optionRefs.current[next]?.scrollIntoView({ block: 'nearest' })
          return next
        })
        return
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightedIndex(prev => {
          const next = prev > 0 ? prev - 1 : 0
          // Scroll into view if needed
          optionRefs.current[next]?.scrollIntoView({ block: 'nearest' })
          return next
        })
        return
      }

      if (e.key === 'Enter' && highlightedIndex >= 0) {
        e.preventDefault()
        const options = [null, ...sources]
        handleSourceSelect(options[highlightedIndex], highlightedIndex)
        return
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, highlightedIndex, sources, closeDropdown, handleSourceSelect])

  // Update option refs array length when sources change
  useEffect(() => {
    optionRefs.current = optionRefs.current.slice(0, sources.length + 1)
  }, [sources.length])

  const selectedSourceName = selectedSource 
    ? (selectedSourceUnavailable ? `${formatFieldName(selectedSource)} (Unavailable)` : formatFieldName(selectedSource))
    : 'Select Field'
  const dropdownId = 'field-selector-dropdown'

  return (
    <div ref={selectorRef} className='relative' style={{ zIndex: 20, pointerEvents: 'auto' }}>
      {/* Tesla-inspired dark button with blue hover accent */}
      <button
        ref={buttonRef}
        onClick={toggleDropdown}
        disabled={loading}
        className='bg-gray-800 dark:bg-gray-800 rounded-soft border border-palette-border/30 text-white hover:bg-palette-nav-blue/20 transition-colors duration-200 px-2 py-1 text-[10px] font-medium flex items-center justify-between disabled:opacity-50 disabled:cursor-not-allowed rounded-none'
        aria-label='Select field'
        aria-haspopup='listbox'
        aria-expanded={isOpen}
        aria-controls={dropdownId}
        style={{ position: 'relative', zIndex: 20, pointerEvents: 'auto' }}
      >
        {loading ? (
          <span className='truncate'>Loading fields...</span>
        ) : selectedSource ? (
          <span className='truncate'>{selectedSourceName}</span>
        ) : (
          <MapIcon className='w-4 h-4 shrink-0' aria-hidden='true' />
        )}
        <svg
          className='w-3.5 h-3.5 ml-1 shrink-0'
          fill='none'
          stroke='currentColor'
          viewBox='0 0 24 24'
          xmlns='http://www.w3.org/2000/svg'
        >
          {isOpen ? (
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M5 15l7-7 7 7'
            />
          ) : (
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M19 9l-7 7-7-7'
            />
          )}
        </svg>
      </button>

      {error && (
        <div className='mt-1.5 text-palette-error text-sm'>
          {error}
        </div>
      )}

      {isOpen && !loading && (
        <>
          {/* Dark dropdown with transparency, backdrop blur, and rounded edges */}
          <div
          id={dropdownId}
          role='listbox'
          aria-activedescendant={highlightedIndex >= 0 ? `field-option-${highlightedIndex}` : undefined}
          className='absolute top-full mt-0.5 left-0 min-w-64 w-max backdrop-blur-md rounded-soft border border-palette-border/30 shadow-sm overflow-hidden max-h-64 overflow-y-auto scrollbar-hide'
          style={{ position: 'absolute', zIndex: 100, pointerEvents: 'auto' }}
        >
          <button
            id='field-option-0'
            ref={el => {
              optionRefs.current[0] = el
            }}
            role='option'
            aria-selected={selectedSource === null}
            onClick={() => handleSourceSelect(null, 0)}
            className={`block w-full text-left px-3 py-1.5 text-[10px] font-medium transition-colors duration-200 ${
              selectedSource === null || highlightedIndex === 0
                ? 'text-palette-primary bg-palette-dropdown-selected border-l-2 border-l-palette-selection-accent'
                : 'text-palette-secondary hover:text-palette-primary hover:bg-palette-nav-blue/20 hover:border-l-palette-selection-accent/30 border-l-2 border-transparent'
            }`}
            style={{ position: 'relative', zIndex: 100, pointerEvents: 'auto' }}
          >
            None
          </button>
          {fieldList.length === 0 ? (
            <div
              role='option'
              className='block w-full text-left px-3 py-1.5 text-[10px] font-medium text-palette-secondary opacity-50 cursor-not-allowed'
              style={{ position: 'relative', zIndex: 100 }}
            >
              No fields available
            </div>
          ) : (
            sources.map((source, index) => {
              const optionIndex = index + 1
              return (
                <button
                  key={source.id}
                  id={`field-option-${optionIndex}`}
                  ref={el => {
                    optionRefs.current[optionIndex] = el
                  }}
                  role='option'
                  aria-selected={selectedSource?.id === source.id}
                  onClick={() => handleSourceSelect(source, optionIndex)}
                  className={`block w-full text-left px-3 py-1.5 text-[10px] font-medium transition-colors duration-200 truncate ${
                    selectedSource?.id === source.id || highlightedIndex === optionIndex
                      ? 'text-palette-primary bg-palette-dropdown-selected border-l-2 border-l-palette-selection-accent'
                      : 'text-palette-secondary hover:text-palette-primary hover:bg-palette-nav-blue/20 hover:border-l-palette-selection-accent/30 border-l-2 border-transparent'
                  }`}
                  style={{ position: 'relative', zIndex: 100, pointerEvents: 'auto' }}
                  title={formatFieldName(source)}
                >
                  {formatFieldName(source)}
                </button>
              )
            })
          )}
        </div>
        </>
      )}
    </div>
  )
}

