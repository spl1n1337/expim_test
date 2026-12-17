'use client'

import { useMemo } from 'react'
import { useAnalytics } from '@/components/analytics-provider'
import { SectionTitle } from '@/components/section-title'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { money, shortDate, units } from '@/lib/format'

export function OverviewDynamics() {
  const { sales, openSale } = useAnalytics()

  const byDay = useMemo(() => {
    const map = new Map<
      string,
      { date: string; revenue: number; cogs: number; expenses: number; profit: number; qty: number }
    >()
    for (const s of sales) {
      const expenses = s.commission + s.logistics + s.advertising
      const profit = s.revenue - s.cogs - expenses
      const prev = map.get(s.date) || {
        date: s.date,
        revenue: 0,
        cogs: 0,
        expenses: 0,
        profit: 0,
        qty: 0,
      }
      prev.revenue += s.revenue
      prev.cogs += s.cogs
      prev.expenses += expenses
      prev.profit += profit
      prev.qty += s.quantity
      map.set(s.date, prev)
    }
    return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
  }, [sales])

  const maxDayRevenue = Math.max(...byDay.map((d) => d.revenue), 1)

  const topSales = useMemo(() => {
    return [...sales]
      .map((s) => ({
        ...s,
        profit: s.revenue - s.cogs - s.commission - s.logistics - s.advertising,
      }))
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 8)
  }, [sales])

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <SectionTitle
            title="Динамика по дням"
            tip="Выручка и прибыль по датам продаж в выбранном периоде"
          />
        </CardHeader>
        <CardContent className="space-y-3">
          {byDay.length === 0 && (
            <div className="text-sm text-muted-foreground">Нет продаж за период</div>
          )}
          {byDay.map((day) => (
            <div key={day.date} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{shortDate(day.date)}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {units(day.qty)} · прибыль {money(day.profit)}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary/80"
                  style={{ width: `${(day.revenue / maxDayRevenue) * 100}%` }}
                />
              </div>
              <div className="flex justify-between font-mono text-xs text-muted-foreground">
                <span>Выручка {money(day.revenue)}</span>
                <span>FIFO {money(day.cogs)}</span>
                <span>Расходы {money(day.expenses)}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <SectionTitle
            title="Топ продаж по прибыли"
            tip="Клик по строке открывает FIFO и ledger"
          />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Товар</TableHead>
                <TableHead>МП</TableHead>
                <TableHead className="text-right">Выручка</TableHead>
                <TableHead className="text-right">Прибыль</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topSales.map((s) => (
                <TableRow
                  key={s.id}
                  className="cursor-pointer"
                  onClick={() => void openSale(s.id)}
                >
                  <TableCell>{shortDate(s.date)}</TableCell>
                  <TableCell>{s.product}</TableCell>
                  <TableCell>
                    <Badge variant={s.marketplaceCode === 'wb' ? 'wb' : 'ozon'}>
                      {s.marketplace}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">{money(s.revenue)}</TableCell>
                  <TableCell className="text-right font-mono text-primary">
                    {money(s.profit)}
                  </TableCell>
                </TableRow>
              ))}
              {topSales.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    Нет продаж
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
