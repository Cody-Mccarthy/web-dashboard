import React from 'react'
import type { Map as MapboxMap } from 'mapbox-gl'
import { type Source } from '@/types/domain/source'
import { type Field } from '@/types/domain/field'

export type OverviewViewProps = {
  fields: Field[]
  isLoading: boolean
  isError: boolean
  error: Error | null
}

export type FieldDashboardViewProps = {
  source: Source
  fields: Field[]
  isLoading: boolean
  isError: boolean
  error: Error | null
}

export type JobCreationViewProps = FieldDashboardViewProps & {
  mapRef?: React.RefObject<MapboxMap | null>
}

export interface ViewConfig<TProps = {}> {
  id: string
  component: React.ComponentType<TProps>
  displayName: string
  description?: string
}

export interface ViewRegistryMap {
  overview: ViewConfig<OverviewViewProps>
  field: ViewConfig<FieldDashboardViewProps>
  jobCreation: ViewConfig<JobCreationViewProps>
}

export type ViewType = keyof ViewRegistryMap

export interface ViewProps {
  source?: Source
  className?: string
}

