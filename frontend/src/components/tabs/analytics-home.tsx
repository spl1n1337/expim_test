'use client'

import { useCallback, useMemo } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { OverviewDynamics } from '@/components/tabs/overview-dynamics'
import { OverviewEfficiency } from '@/components/tabs/overview-efficiency'
import { OverviewMarketplaces } from '@/components/tabs/overview-marketplaces'
import { OverviewProductsPnl } from '@/components/tabs/overview-products-pnl'
import { OverviewTab } from '@/components/tabs/overview-tab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const TABS = [
  { value: 'summary', label: 'Сводка' },
  { value: 'efficiency', label: 'Эффективность' },
  { value: 'dynamics', label: 'Динамика' },
  { value: 'products', label: 'P&L по товарам' },
  { value: 'marketplaces', label: 'Площадки' },
] as const

type TabValue = (typeof TABS)[number]['value']

function isTabValue(v: string | null): v is TabValue {
  return TABS.some((t) => t.value === v)
}

export function AnalyticsHome() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const tab = useMemo<TabValue>(() => {
    const raw = searchParams.get('tab')
    return isTabValue(raw) ? raw : 'summary'
  }, [searchParams])

  const onTabChange = useCallback(
    (value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value === 'summary') params.delete('tab')
      else params.set('tab', value)
      const qs = params.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    },
    [pathname, router, searchParams],
  )

  return (
    <Tabs value={tab} onValueChange={onTabChange} className="w-full">
      <TabsList>
        {TABS.map((t) => (
          <TabsTrigger key={t.value} value={t.value}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="summary">
        <OverviewTab />
      </TabsContent>
      <TabsContent value="efficiency">
        <OverviewEfficiency />
      </TabsContent>
      <TabsContent value="dynamics">
        <OverviewDynamics />
      </TabsContent>
      <TabsContent value="products">
        <OverviewProductsPnl />
      </TabsContent>
      <TabsContent value="marketplaces">
        <OverviewMarketplaces />
      </TabsContent>
    </Tabs>
  )
}
