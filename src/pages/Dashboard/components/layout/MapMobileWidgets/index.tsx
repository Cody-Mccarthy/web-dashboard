import React, { useState, useRef } from 'react'

export interface MapMobileWidgetsProps {
  children: React.ReactNode
  className?: string
}

export const MapMobileWidgets: React.FC<MapMobileWidgetsProps> = ({
  children,
  className = '',
}) => {
  const [isExpanded, setIsExpanded] = useState(false)
  const [startY, setStartY] = useState<number | null>(null)
  const [currentY, setCurrentY] = useState<number | null>(null)
  const [isDraggingFromHandle, setIsDraggingFromHandle] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement
    // Check if touch started on the handle element
    if (handleRef.current && handleRef.current.contains(target)) {
      setIsDraggingFromHandle(true)
      setStartY(e.touches[0].clientY)
      setCurrentY(e.touches[0].clientY)
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startY === null || !isDraggingFromHandle) return
    
    const touchY = e.touches[0].clientY
    setCurrentY(touchY)
    
    // Avoid preventDefault when expanded and content is scrollable
    if (isExpanded && contentRef.current && contentRef.current.scrollTop > 0) {
      return
    }
    
    // Prevent default scrolling behavior
    e.preventDefault()
  }

  const handleTouchEnd = () => {
    if (startY === null || currentY === null || !isDraggingFromHandle) {
      setStartY(null)
      setCurrentY(null)
      setIsDraggingFromHandle(false)
      return
    }

    const deltaY = startY - currentY
    const threshold = 50

    if (Math.abs(deltaY) > threshold) {
      if (deltaY > 0) {
        // Swipe up - expand
        setIsExpanded(true)
      } else {
        // Swipe down - collapse only when content is at top
        if (contentRef.current && contentRef.current.scrollTop <= 0) {
          setIsExpanded(false)
        }
      }
    }

    setStartY(null)
    setCurrentY(null)
    setIsDraggingFromHandle(false)
  }

  return (
    <aside
      ref={containerRef}
      role="complementary"
      aria-label="Mobile widgets"
      aria-expanded={isExpanded}
      aria-live="polite"
      className={`md:hidden fixed bottom-0 left-0 right-0 z-40 bg-black/90 rounded-soft shadow-xl transition-all duration-300 ease-out pointer-events-auto ${isExpanded ? 'h-[60vh]' : 'h-20'} ${className}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Drag handle */}
      <div
        ref={handleRef}
        tabIndex={0}
        className="touch-none w-16 h-1.5 bg-gray-600 rounded-full mx-auto mt-2 mb-3 py-5 cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setIsExpanded(!isExpanded)
          }
        }}
        aria-label={isExpanded ? 'Swipe down to collapse widgets' : 'Swipe up to expand widgets'}
        aria-controls="mobile-widgets-content"
      />

      {/* Scrollable content area */}
      <div
        ref={contentRef}
        id="mobile-widgets-content"
        className={`grid grid-cols-1 auto-rows-[10rem] gap-3 p-4 scrollbar-hide ${isExpanded ? 'overflow-y-auto' : 'overflow-hidden'}`}
      >
        {children}
      </div>
    </aside>
  )
}

