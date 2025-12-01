import type { ReactNode } from 'react'
import type { HTMLAttributes } from 'react'

export type WidgetSize = '1x1' | '2x1' | '1x2' | '2x2'
export type WidgetVariant = 'overlay' | 'card'

export interface WidgetProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  size: WidgetSize
  children: ReactNode
  /** Optional visible heading rendered at the top of the widget body */
  title?: string
  /** Visual style variant: 'overlay' (default, transparent borderless) or 'card' (bordered with background) */
  variant?: WidgetVariant
}

