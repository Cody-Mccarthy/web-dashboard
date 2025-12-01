import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { useMapView } from '@/pages/Dashboard/components/MapView/useMapView'
import { type ReactElement } from 'react'

vi.mock('@/services/api/config', () => ({
  config: {
    mapboxToken: 'test-token',
    mapStyleUrl: 'mapbox://styles/test',
  },
}))

const mapboxMockState: { lastInstance: any } = { lastInstance: null }

vi.mock('mapbox-gl', () => {
  const eventHandlers = new Map<string, Set<(...args: any[]) => void>>()

  class MockMap {
    public flyTo = vi.fn()
    public jumpTo = vi.fn()
    public fitBounds = vi.fn()
    public setMinZoom = vi.fn()
    public setMaxZoom = vi.fn()
    public remove = vi.fn()
    public getSource = vi.fn()
    public setStyleLoaded = vi.fn((value: boolean) => {
      this.styleLoaded = value
    })
    public cameraForBounds = vi.fn(() => ({
      center: [0, 0],
      zoom: 10,
    }))

    private styleLoaded = true

    constructor() {
      mapboxMockState.lastInstance = this
    }

    public isStyleLoaded() {
      return this.styleLoaded
    }

    public on(event: string, handler: (...args: any[]) => void) {
      const handlers = eventHandlers.get(event) ?? new Set()
      handlers.add(handler)
      eventHandlers.set(event, handlers)
    }

    public once(event: string, handler: (...args: any[]) => void) {
      this.on(event, (...args: any[]) => {
        handler(...args)
        this.off(event, handler)
      })
    }

    public off(event: string, handler: (...args: any[]) => void) {
      const handlers = eventHandlers.get(event)
      if (!handlers) return
      handlers.delete(handler)
      if (handlers.size === 0) {
        eventHandlers.delete(event)
      }
    }
  }

  return {
    __esModule: true,
    default: {
      Map: MockMap,
      accessToken: '',
    },
    Map: MockMap,
  }
})

type TestComponentProps = {
  bounds?: [number, number, number, number]
  fly?: boolean
  pin?: { longitude: number; latitude: number }
}

function TestComponent({ bounds, fly = true, pin }: TestComponentProps): ReactElement {
  const { containerRef } = useMapView({
    accessToken: 'test-token',
    bounds,
    fly,
    moveSeq: 0,
    pin: pin ?? { longitude: -90, latitude: 45 },
  })

  return <div ref={containerRef} />
}

describe('useMapView pin fallback', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mapboxMockState.lastInstance = null
  })

  afterEach(() => {
    cleanup()
  })

  it('uses pin fallback when bounds are missing', async () => {
    render(<TestComponent fly pin={{ longitude: -95.5, latitude: 40.2 }} />)

    await waitFor(() => {
      expect(mapboxMockState.lastInstance?.flyTo).toHaveBeenCalled()
    })

    const callArgs = mapboxMockState.lastInstance?.flyTo.mock.calls[0]?.[0] as
      | { center: [number, number]; zoom: number }
      | undefined

    expect(callArgs).toBeDefined()
    expect(callArgs?.center).toEqual([-95.5, 40.2])
    expect(callArgs?.zoom).toBe(16)
  })

  it('skips pin fallback when bounds are provided', async () => {
    render(
      <TestComponent
        bounds={[0, 0, 1, 1]}
        fly={false}
        pin={{ longitude: -95.5, latitude: 40.2 }}
      />,
    )

    await waitFor(() => {
      expect(mapboxMockState.lastInstance).not.toBeNull()
    })

    expect(mapboxMockState.lastInstance?.jumpTo).not.toHaveBeenCalled()
  })
})


