'use client'

import { Loader2 } from 'lucide-react'
import { useAnalytics } from '@/components/analytics-provider'
import { cn } from '@/lib/utils'

export function TabContent({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const { loading, summary } = useAnalytics()

  return (
    <div className={cn('relative min-h-[240px]', className)}>
      {summary ? (
        <div
          className={cn(
            'transition-opacity duration-150',
            loading && 'pointer-events-none opacity-40',
          )}
          aria-busy={loading}
        >
          {children}
        </div>
      ) : null}

      {loading && (
        <div
          className={cn(
            'absolute inset-0 z-10 flex items-center justify-center',
            summary ? 'bg-background/50' : 'bg-transparent',
          )}
          role="status"
          aria-live="polite"
          aria-label="Загрузка данных"
        >
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  )
}
