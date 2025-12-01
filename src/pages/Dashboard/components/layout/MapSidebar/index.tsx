import React from 'react'

export interface MapSidebarProps {
  children: React.ReactNode
  className?: string
}

export const MapSidebar: React.FC<MapSidebarProps> = ({
  children,
  className = '',
}) => {
  return (
    <aside
      role="complementary"
      aria-label="Map widgets"
      style={{ 
        top: 'calc(var(--header-height, 5rem) + 1rem)', 
        height: 'calc(100vh - var(--header-height, 5rem) - 2rem)'
      }}
      className={`hidden md:block fixed right-2 w-80 z-40 bg-black/80 backdrop-blur-md rounded-soft shadow-md pointer-events-auto ${className}`}
    >
      <div className="grid grid-cols-2 auto-rows-[8rem] gap-3 p-4 overflow-y-auto scrollbar-hide h-full">
        {children}
      </div>
    </aside>
  )
}

