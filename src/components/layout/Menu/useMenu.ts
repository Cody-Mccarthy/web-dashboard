import { useState } from 'react'

export function useMenu(): {
  isOpen: boolean
  toggleMenu: () => void
  closeMenu: () => void
} {
  const [isOpen, setIsOpen] = useState<boolean>(false)

  const toggleMenu = () => {
    setIsOpen(prev => !prev)
  }

  const closeMenu = () => {
    setIsOpen(false)
  }

  return { isOpen, toggleMenu, closeMenu }
}
