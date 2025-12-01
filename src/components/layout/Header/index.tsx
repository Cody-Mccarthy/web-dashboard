import { ThemeToggle } from '../ThemeToggle'
import { Menu } from '../Menu'

export function Header() {
  return (
    <header className='fixed top-0 left-0 right-0 z-50 h-16 bg-black/80 backdrop-blur-md shadow-sm'>
      <div className='h-full flex items-center justify-between px-4 md:px-6'>
        {/* Tesla-inspired bold branding with optional text label */}
        <div className='flex items-center font-bold'>
          <img src='/Logo.png' alt='Dashboard' className='h-8 w-auto' />
        </div>

        {/* Right side - Theme toggle and Menu */}
        <div className='flex items-center gap-3'>
          <ThemeToggle />
          <Menu />
        </div>
      </div>
    </header>
  )
}
