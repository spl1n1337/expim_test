'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/components/auth-provider'
import { AnalyticsProvider, useAnalytics } from '@/components/analytics-provider'
import { DateRangePicker } from '@/components/date-range-picker'
import { MarketplaceFilter } from '@/components/marketplace-filter'
import { SaleDetailDialog } from '@/components/sale-detail-dialog'
import { TabContent } from '@/components/tab-content'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const NAV = [
  { href: '/', label: 'Общая аналитика' },
  { href: '/sales', label: 'Продажи' },
  { href: '/receipts', label: 'Поступления' },
  { href: '/inventory', label: 'Остатки' },
]

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { error } = useAnalytics()
  const { user, logout } = useAuth()

  return (
    <TooltipProvider delayDuration={150}>
      <div className="mx-auto max-w-6xl px-4 py-6 pb-16">
        <header className="mb-6 flex flex-wrap items-start justify-between gap-5">
          <div className="pt-1">
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-primary">EXPIM</div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Управленческая аналитика
            </h1>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <MarketplaceFilter />
            <DateRangePicker />
            <div className="flex flex-col items-end gap-1">
              <span className="max-w-[180px] truncate text-[11px] text-muted-foreground">
                {user?.email}
              </span>
              <Button type="button" variant="outline" className="h-9" onClick={logout}>
                Выйти
              </Button>
            </div>
          </div>
        </header>

        <nav className="mb-5 inline-flex h-auto w-full flex-wrap items-center justify-start gap-1 rounded-lg bg-muted p-1 text-muted-foreground">
          {NAV.map((item) => {
            const active = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-all',
                  active
                    ? 'bg-background text-foreground shadow'
                    : 'hover:bg-background/50 hover:text-foreground',
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        {error && (
          <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}

        <TabContent>{children}</TabContent>
        <SaleDetailDialog />
      </div>
    </TooltipProvider>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, user } = useAuth()

  if (!ready) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
        Проверка сессии…
      </div>
    )
  }

  if (!user) return null

  return (
    <AnalyticsProvider>
      <ShellInner>{children}</ShellInner>
    </AnalyticsProvider>
  )
}
