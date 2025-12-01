import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

type Theme = 'light' | 'dark'

interface ThemeStore {
  theme: Theme
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
}

/**
 * Helper function to get initial theme based on system preference or legacy storage.
 * Guards for SSR/test environments.
 */
function getInitialTheme(): Theme {
  // Check for legacy 'theme' key in localStorage (migration)
  if (typeof window !== 'undefined') {
    const legacyTheme = localStorage.getItem('theme') as Theme | null
    if (legacyTheme === 'light' || legacyTheme === 'dark') {
      // Remove legacy key after reading to avoid divergence
      localStorage.removeItem('theme')
      return legacyTheme
    }
  }
  
  // Default to 'dark' for Tesla-inspired UI (SSR/test fallback also 'dark')
  return 'dark'
}

/**
 * Helper function to update the DOM with the current theme.
 * Guards for SSR/test environments.
 */
function updateDomTheme(theme: Theme) {
  if (typeof document === 'undefined') {
    return
  }
  
  const root = document.documentElement
  if (theme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
}

const initialTheme = getInitialTheme()

// Store reference to get function for use in onRehydrateStorage callback
let storeGet: (() => ThemeStore) | null = null

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => {
      // Capture get function for use in onRehydrateStorage callback
      storeGet = get
      
      // Apply DOM class for initial theme during initialization
      updateDomTheme(initialTheme)
      
      return {
        theme: initialTheme,
        
        toggleTheme: () => {
          set((state) => {
            const newTheme = state.theme === 'light' ? 'dark' : 'light'
            updateDomTheme(newTheme)
            return { theme: newTheme }
          })
        },
        
        setTheme: (theme) => {
          set({ theme })
          updateDomTheme(theme)
        },
      }
    },
    {
      name: 'theme',
      storage: createJSONStorage(() => (typeof window !== 'undefined' ? localStorage : undefined)),
      onRehydrateStorage: () => (state) => {
        // Always call updateDomTheme with current store state, even when no persisted theme is present
        if (storeGet) {
          updateDomTheme(storeGet().theme)
        }
      },
    }
  )
)

