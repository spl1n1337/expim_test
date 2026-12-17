'use client'

import { useAnalytics } from '@/components/analytics-provider'
import { HelpTooltip } from '@/components/help-tooltip'
import { SectionTitle } from '@/components/section-title'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { money, pct, units } from '@/lib/format'
import { cn } from '@/lib/utils'

export function OverviewTab() {
  const { summary, byProduct, byMarketplace, inventory, profitBreakdown } = useAnalytics()
  if (!summary) return null

  const maxProfit = Math.max(...byProduct.map((r) => Math.abs(r.profit)), 1)
  const maxExpense = Math.max(...byMarketplace.map((r) => Number(r.expenses) || 0), 1)

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi
          title="Сколько заработали"
          tip="Прибыль = выручка − себестоимость FIFO − расходы площадок"
          value={money(summary.profit)}
          hint={`Маржа ${pct(summary.marginPct)} · ${units(summary.soldQty)}`}
          tone="positive"
        />
        <Kpi
          title="Выручка"
          tip="Сумма продаж за выбранный период"
          value={money(summary.revenue)}
          hint={units(summary.soldQty)}
        />
        <Kpi
          title="Расходы площадок"
          tip="Комиссия, логистика и реклама маркетплейсов"
          value={money(summary.totalExpenses)}
          hint={`Ком. ${money(summary.commission)} · Лог. ${money(summary.logistics)} · Рекл. ${money(summary.advertising)}`}
          tone="warn"
        />
        <Kpi
          title="Себестоимость FIFO"
          tip="Списано по партиям закупок методом FIFO"
          value={money(summary.cogs)}
          hint={units(summary.soldQty)}
        />
        <Kpi
          title="Деньги в остатках"
          tip="Текущая стоимость непроданных FIFO-партий (не зависит от фильтра периода)"
          value={money(summary.inventoryValue)}
          hint={units(summary.inventoryQty)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <SectionTitle
              title="Из чего собрана прибыль"
              tip="Детализация финансового показателя за период"
            />
          </CardHeader>
          <CardContent className="space-y-2">
            {profitBreakdown.map((row) => (
              <div
                key={row.label}
                className={cn(
                  'flex items-center justify-between rounded-lg border px-3 py-2',
                  row.tone === 'positive' && 'bg-primary/10 border-primary/30',
                )}
              >
                <span>{row.label}</span>
                <span
                  className={cn(
                    'font-mono',
                    row.tone === 'positive' && 'text-primary',
                    row.tone === 'warn' && 'text-[hsl(var(--warning))]',
                  )}
                >
                  {money(row.amount)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionTitle
              title="Какие товары приносят прибыль"
              tip="После FIFO и расходов маркетплейсов"
            />
          </CardHeader>
          <CardContent className="space-y-3">
            {byProduct.map((row) => (
              <div key={row.productId} className="grid grid-cols-[88px_1fr_120px] gap-2 items-center">
                <div className="font-medium truncate">{row.product}</div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(Math.abs(row.profit) / maxProfit) * 100}%` }}
                  />
                </div>
                <div className="text-right font-mono text-xs">
                  <div>{money(row.profit)}</div>
                  <div className="text-muted-foreground">
                    {pct(row.marginPct)} · {units(row.quantity)}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionTitle
              title="Где самые высокие расходы"
              tip="Комиссия + логистика + реклама"
            />
          </CardHeader>
          <CardContent className="space-y-3">
            {byMarketplace.map((row) => (
              <div key={row.marketplaceId} className="grid grid-cols-[100px_1fr_110px] gap-2 items-center">
                <div className="font-medium truncate">{row.marketplace}</div>
                <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[hsl(var(--warning))]"
                    style={{ width: `${(Number(row.expenses) / maxExpense) * 100}%` }}
                  />
                </div>
                <div className="text-right font-mono text-xs">
                  <div>{money(row.expenses)}</div>
                  <div className="text-muted-foreground">{units(row.quantity)}</div>
                </div>
              </div>
            ))}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Площадка</TableHead>
                  <TableHead className="text-right">Ед.</TableHead>
                  <TableHead className="text-right">Выручка</TableHead>
                  <TableHead className="text-right">Расходы</TableHead>
                  <TableHead className="text-right">Прибыль</TableHead>
                  <TableHead className="text-right">Маржа</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byMarketplace.map((row) => (
                  <TableRow key={row.marketplaceId}>
                    <TableCell>{row.marketplace}</TableCell>
                    <TableCell className="text-right font-mono">{units(row.quantity)}</TableCell>
                    <TableCell className="text-right font-mono">{money(row.revenue)}</TableCell>
                    <TableCell className="text-right font-mono">{money(row.expenses)}</TableCell>
                    <TableCell className="text-right font-mono">{money(row.profit)}</TableCell>
                    <TableCell className="text-right font-mono">{pct(row.marginPct)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionTitle
              title="Капитал в товарных остатках"
              tip="Непроданные FIFO-партии"
            />
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 mb-4 rounded-lg border p-3">
              <div>
                <div className="text-xs uppercase text-muted-foreground">Всего</div>
                <div className="font-mono text-lg">{money(inventory?.totalValue || 0)}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-muted-foreground">Единиц</div>
                <div className="font-mono text-lg">{units(inventory?.totalQty || 0)}</div>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Товар</TableHead>
                  <TableHead className="text-right">Кол-во</TableHead>
                  <TableHead className="text-right">Стоимость</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(inventory?.byProduct || []).map((row) => (
                  <TableRow key={row.productId}>
                    <TableCell>{row.product}</TableCell>
                    <TableCell className="text-right font-mono">{units(row.qty)}</TableCell>
                    <TableCell className="text-right font-mono">{money(row.value)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Kpi({
  title,
  tip,
  value,
  hint,
  tone,
}: {
  title: string
  tip: string
  value: string
  hint: string
  tone?: 'positive' | 'warn'
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-2 flex items-center gap-1.5">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{title}</div>
          <HelpTooltip text={tip} />
        </div>
        <div
          className={cn(
            'font-mono text-xl font-medium break-words',
            tone === 'positive' && 'text-primary',
            tone === 'warn' && 'text-[hsl(var(--warning))]',
          )}
        >
          {value}
        </div>
        <div className="text-xs text-muted-foreground mt-1.5">{hint}</div>
      </CardContent>
    </Card>
  )
}
