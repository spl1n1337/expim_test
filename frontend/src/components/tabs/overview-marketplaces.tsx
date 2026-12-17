'use client'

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
import { money, pct, units } from '@/lib/format'
import { cn } from '@/lib/utils'

export function OverviewMarketplaces() {
  const { summary, byMarketplace } = useAnalytics()
  if (!summary) return null

  const maxRevenue = Math.max(...byMarketplace.map((r) => Number(r.revenue) || 0), 1)
  const maxExpense = Math.max(...byMarketplace.map((r) => Number(r.expenses) || 0), 1)
  const maxProfit = Math.max(...byMarketplace.map((r) => Math.abs(r.profit)), 1)

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {byMarketplace.map((row) => {
          const revShare = summary.revenue > 0 ? (row.revenue / summary.revenue) * 100 : 0
          return (
            <Card key={row.marketplaceId}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <SectionTitle title={row.marketplace} tip="Показатели площадки за период" />
                  <Badge variant={row.marketplaceCode === 'wb' ? 'wb' : 'ozon'}>
                    {row.marketplaceCode.toUpperCase()}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-xs text-muted-foreground">
                  Доля выручки {pct(revShare)} · {units(row.quantity)}
                </div>
                <MiniBar
                  label="Выручка"
                  value={money(row.revenue)}
                  width={(row.revenue / maxRevenue) * 100}
                  tone="bg-foreground/30"
                />
                <MiniBar
                  label="FIFO"
                  value={money(row.cogs)}
                  width={(row.cogs / Math.max(summary.cogs, 1)) * 100}
                  tone="bg-muted-foreground/40"
                />
                <MiniBar
                  label="Расходы"
                  value={money(row.expenses)}
                  width={(row.expenses / maxExpense) * 100}
                  tone="bg-[hsl(var(--warning))]"
                />
                <MiniBar
                  label="Прибыль"
                  value={`${money(row.profit)} · ${pct(row.marginPct)}`}
                  width={(Math.abs(row.profit) / maxProfit) * 100}
                  tone="bg-primary"
                />
                <div className="grid grid-cols-3 gap-2 rounded-lg border p-3 text-center text-xs">
                  <div>
                    <div className="text-muted-foreground">Комиссия</div>
                    <div className="font-mono">{money(row.commission)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Логистика</div>
                    <div className="font-mono">{money(row.logistics)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Реклама</div>
                    <div className="font-mono">{money(row.advertising)}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardHeader>
          <SectionTitle title="Сводная таблица площадок" tip="Все метрики в одном месте" />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Площадка</TableHead>
                <TableHead className="text-right">Ед.</TableHead>
                <TableHead className="text-right">Выручка</TableHead>
                <TableHead className="text-right">FIFO</TableHead>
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
                  <TableCell className="text-right font-mono">{money(row.cogs)}</TableCell>
                  <TableCell className="text-right font-mono">{money(row.expenses)}</TableCell>
                  <TableCell className="text-right font-mono">{money(row.profit)}</TableCell>
                  <TableCell className="text-right font-mono">{pct(row.marginPct)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function MiniBar({
  label,
  value,
  width,
  tone,
}: {
  label: string
  value: string
  width: number
  tone: string
}) {
  return (
    <div className="grid grid-cols-[64px_1fr_auto] items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full', tone)}
          style={{ width: `${Math.min(width, 100)}%` }}
        />
      </div>
      <span className="font-mono text-muted-foreground">{value}</span>
    </div>
  )
}
