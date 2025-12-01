import { useId } from 'react'
import { type WidgetProps, type WidgetSize } from '@/types/ui/widget'

function getSizeClasses(size: WidgetSize): string {
  const sizeMap: Record<WidgetSize, string> = {
    '1x1': 'col-span-1 row-span-1',
    '2x1': 'col-span-1 md:col-span-2 row-span-1',
    '1x2': 'col-span-1 row-span-1 md:row-span-2',
    '2x2': 'col-span-1 md:col-span-2 row-span-2',
  }
  return sizeMap[size]
}

function getVariantClasses(variant: 'overlay' | 'card' = 'overlay'): string {
  if (variant === 'card') {
    return 'bg-palette-surface border border-palette-border rounded-soft shadow-sm'
  }
  return 'bg-transparent rounded-soft'
}

export function Widget({
  size,
  children,
  className,
  title,
  variant = 'overlay',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...rest
}: WidgetProps) {
  const generatedHeadingId = useId()
  const gridClasses = getSizeClasses(size)
  const variantClasses = getVariantClasses(variant)
  const baseClasses = `${variantClasses} p-2`
  const combinedClasses = `${baseClasses} ${gridClasses} ${className || ''}`.trim()

  // Only set role="region" when an accessible name is provided
  const computedAriaLabelledBy =
    ariaLabelledBy ?? (title ? generatedHeadingId : undefined)
  const role = ariaLabel || computedAriaLabelledBy ? 'region' : undefined

  return (
    <div
      className={combinedClasses}
      role={role}
      aria-label={ariaLabel}
      aria-labelledby={computedAriaLabelledBy}
      {...rest}
    >
      {title ? (
        <h2
          id={generatedHeadingId}
          className='text-xs font-bold uppercase tracking-wide text-palette-text-secondary mb-2'
        >
          {title}
        </h2>
      ) : null}
      {children}
    </div>
  )
}

