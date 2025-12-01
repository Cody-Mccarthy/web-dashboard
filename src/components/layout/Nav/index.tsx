import { navItems } from '../navItems'

export function Nav() {
  return (
    <nav className='fixed left-0 top-16 bottom-0 w-24 bg-palette-surface-elevated border-r border-palette-border hidden lg:block z-40'>
      <div className='h-full flex flex-col py-4'>
        <div className='flex flex-col items-center border-b border-palette-border'>
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className='block px-4 py-1.5 text-xs font-medium text-palette-secondary hover:text-palette-primary hover:bg-palette-dropdown-hover hover:border-l-palette-selection-accent/30 border-l-2 border-transparent transition-colors duration-200'
            >
              {item.label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  )
}
