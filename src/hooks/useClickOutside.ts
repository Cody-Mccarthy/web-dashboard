import { useEffect } from 'react'
import type React from 'react'

/**
 * Custom hook for detecting clicks outside a referenced element.
 * Uses pointerup events with shadow DOM support for reliable detection.
 *
 * @param ref - A React ref object pointing to the element to monitor
 * @param callback - Function to call when a click outside is detected
 * @param enabled - Optional boolean to conditionally enable/disable the listener (defaults to true)
 */
export function useClickOutside<T extends HTMLElement = HTMLElement>(
  ref: React.RefObject<T | null>,
  callback: () => void,
  enabled: boolean = true
): void {
  useEffect(() => {
    function handlePointerUp(event: PointerEvent) {
      // Only process left-button presses
      if (event.button !== 0) {
        return
      }

      const target = event.target as Node | null
      if (!target || !ref.current) {
        return
      }

      // Check if the click target is inside the referenced element
      // Use composedPath to handle shadow DOM and ensure we catch all nested elements
      const path = event.composedPath ? event.composedPath() : [target]
      const isInside = path.some(
        (node) => node instanceof Node && ref.current?.contains(node)
      )

      if (!isInside) {
        callback()
      }
    }

    if (enabled) {
      // Use pointerup instead of pointerdown so onClick handlers fire first
      document.addEventListener('pointerup', handlePointerUp)

      return () => {
        document.removeEventListener('pointerup', handlePointerUp)
      }
    }
  }, [ref, callback, enabled])
}
