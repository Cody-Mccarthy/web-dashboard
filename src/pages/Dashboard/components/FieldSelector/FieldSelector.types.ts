import { type Source } from '@/types/domain/source'

export interface FieldSelectorProps {
  selectedSource: Source | null
  onSourceChange: (source: Source | null) => void
}

