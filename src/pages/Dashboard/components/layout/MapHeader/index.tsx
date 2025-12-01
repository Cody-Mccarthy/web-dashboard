import React, { useLayoutEffect, useRef } from 'react'

export interface MapHeaderProps {
  children: React.ReactNode
  className?: string
}

export const MapHeader = React.forwardRef<HTMLElement, MapHeaderProps>(
  ({ children, className = '' }, ref) => {
    const headerRef = useRef<HTMLElement>(null)

    // Set ref callback that handles both ref types
    const setRef = React.useCallback(
      (node: HTMLElement | null) => {
        headerRef.current = node
        if (typeof ref === 'function') {
          ref(node)
        } else if (ref) {
          ref.current = node
        }
      },
      [ref]
    )

    useLayoutEffect(() => {
      const header = headerRef.current
      if (!header) return

      const updateHeight = () => {
        const height = header.getBoundingClientRect().height
        document.documentElement.style.setProperty('--map-header-height', `${height}px`)
      }

      // Initial measurement
      updateHeight()

      // Use ResizeObserver to watch for size changes
      const resizeObserver = new ResizeObserver(updateHeight)
      resizeObserver.observe(header)

      return () => {
        resizeObserver.disconnect()
      }
    }, [])

    // Tesla-inspired dark, minimal control bar: bg-black/80 for translucency, backdrop-blur-sm for subtle glass effect, rounded-soft for soft edges, shadow-none for flat appearance
    return (
      <header
        ref={setRef}
        role="banner"
        aria-label="Map controls"
        className={`bg-transparent rounded-soft shadow-none px-4 py-2 md:px-3 md:py-2 pointer-events-none ${className}`}
      >
        <div className="pointer-events-auto w-full flex items-center gap-2">
          {children}
        </div>
      </header>
    )
  }
)

MapHeader.displayName = 'MapHeader'

