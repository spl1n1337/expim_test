'use client'

import { HelpTooltip } from '@/components/help-tooltip'
import { cn } from '@/lib/utils'

export function SectionTitle({
  title,
  tip,
  as = 'h3',
  className,
}: {
  title: string
  tip?: string
  as?: 'h2' | 'h3' | 'h4'
  className?: string
}) {
  const Comp = as
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Comp className="font-semibold leading-none tracking-tight">{title}</Comp>
      {tip ? <HelpTooltip text={tip} /> : null}
    </div>
  )
}
