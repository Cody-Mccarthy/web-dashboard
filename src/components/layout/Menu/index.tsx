import { useRef } from 'react'
import { useClickOutside } from '@/hooks/useClickOutside'
import { useMenu } from './useMenu'
import { navItems } from '../navItems'

export function Menu() {
  const { isOpen, toggleMenu, closeMenu } = useMenu()
  const menuRef = useRef<HTMLDivElement>(null)

  useClickOutside(menuRef, closeMenu, isOpen)

  // Determine active route using current pathname
  const currentPath = typeof window !== 'undefined' ? window.location.pathname : ''

  return (
    <div ref={menuRef} className='relative'>
      <button
        onClick={toggleMenu}
        className='p-1 bg-palette-button-bg border border-palette-border text-palette-primary hover:bg-palette-button-hover transition-colors duration-200 rounded-industrial'
        aria-label='Toggle menu'
      >
        <svg
          className='w-3.5 h-3.5'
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
              d='M6 18L18 6M6 6l12 12'
            />
          ) : (
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M4 6h16M4 12h16M4 18h16'
            />
          )}
        </svg>
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className='fixed inset-0 top-16 bg-black/20 backdrop-blur-sm z-40'
            onClick={closeMenu}
          />
          
          {/* Dropdown Menu */}
          <div className='absolute right-0 top-full mt-0.5 w-48 bg-palette-dropdown-bg border border-palette-border shadow-lg z-50 overflow-hidden rounded-industrial'>
            {navItems.map((item) => {
              const isActive = currentPath === item.href
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`block px-3 py-1.5 text-xs font-medium border-l-2 transition-colors duration-200 ${
                    isActive
                      ? 'text-palette-nav-blue bg-palette-nav-blue/10 border-l-palette-selection-accent/30'
                      : 'text-palette-secondary hover:text-palette-primary hover:bg-palette-dropdown-hover hover:border-l-palette-selection-accent/30 border-transparent'
                  }`}
                  onClick={closeMenu}
                >
                  {item.label}
                </a>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
