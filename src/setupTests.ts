import '@testing-library/jest-dom'

import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

import { useDashboardStore } from '@/stores/pages/dashboard'

const baseState = useDashboardStore.getState()

afterEach(() => {
  cleanup()
  useDashboardStore.setState(
    {
      ...baseState,
      selectedSource: null,
      moveSeq: 0,
      aggregateBounds: null,
      layerVisibilityByField: {},
    },
    true,
  )
})


