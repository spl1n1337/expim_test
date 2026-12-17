'use client'

import { useMemo } from 'react'
import { useAnalytics } from '@/components/analytics-provider'
import { SectionTitle } from '@/components/section-title'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { money, pct } from '@/lib/format'
import { cn } from '@/lib/utils'

export function OverviewEfficiency() {
  const { summary, byProduct, byMarketplace } = useAnalytics()

  const unit = useMemo(() => {
    if (!summary) return { revenue: 0, cogs: 0, expenses: 0, profit: 0 }
    const qty = summary.soldQty || 1
    return {
      revenue: summary.revenue / qty,
      cogs: summary.cogs / qty,
      expenses: summary.totalExpenses / qty,
      profit: summary.profit / qty,
    }
  }, [summary])

  const rates = useMemo(() => {
    if (!summary) return { cogs: 0, expenses: 0, commission: 0, logistics: 0, advertising: 0 }
    const rev = summary.revenue
    return {
      cogs: rev > 0 ? (summary.cogs / rev) * 100 : 0,
      expenses: rev > 0 ? (summary.totalExpenses / rev) * 100 : 0,
      commission: rev > 0 ? (summary.commission / rev) * 100 : 0,
      logistics: rev > 0 ? (summary.logistics / rev) * 100 : 0,
      advertising: rev > 0 ? (summary.advertising / rev) * 100 : 0,
    }
  }, [summary])

  const expenseParts = useMemo(() => {
    if (!summary) return []
    const total = summary.totalExpenses || 1
    return [
      {
        label: 'Комиссия',
        amount: summary.commission,
        share: (summary.commission / total) * 100,
        tone: 'bg-primary',
      },
      {
        label: 'Логистика',
        amount: summary.logistics,
        share: (summary.logistics / total) * 100,
        tone: 'bg-[hsl(var(--warning))]',
      },
      {
        label: 'Реклама',
        amount: summary.advertising,
        share: (summary.advertising / total) * 100,
        tone: 'bg-destructive/80',
      },
    ]
  }, [summary])

  const insights = useMemo(() => {
    if (!summary) return []
    const bestProduct = [...byProduct].sort((a, b) => b.profit - a.profit)[0]
    const bestMp = [...byMarketplace].sort((a, b) => b.profit - a.profit)[0]
    const costlyMp = [...byMarketplace].sort((a, b) => b.expenses - a.expenses)[0]
    const items: string[] = []
    if (bestProduct) {
      items.push(
        `Лидер по прибыли — ${bestProduct.product} (${money(bestProduct.profit)}, маржа ${pct(bestProduct.marginPct)})`,
      )
    }
    if (bestMp) {
      items.push(`Сильнее площадка — ${bestMp.marketplace} (${money(bestMp.profit)})`)
    }
    if (costlyMp && costlyMp.expenses > 0) {
      items.push(`Больше расходов на ${costlyMp.marketplace}: ${money(costlyMp.expenses)}`)
    }
    items.push(
      `На 1 ед.: выручка ${money(unit.revenue)}, FIFO ${money(unit.cogs)}, расходы ${money(unit.expenses)}, прибыль ${money(unit.profit)}`,
    )
    return items
  }, [summary, byProduct, byMarketplace, unit])

  if (!summary) return null

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Прибыль на ед." value={money(unit.profit)} hint={`Выручка ${money(unit.revenue)}`} tone="positive" />
        <Metric title="FIFO на ед." value={money(unit.cogs)} hint={`Доля ${pct(rates.cogs)}`} />
        <Metric title="Расходы МП на ед." value={money(unit.expenses)} hint={`Доля ${pct(rates.expenses)}`} tone="warn" />
        <Metric title="Маржа" value={pct(summary.marginPct)} hint={`Прибыль ${money(summary.profit)}`} tone="positive" />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <SectionTitle title="Что важно" tip="Короткие выводы по текущему фильтру" />
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {insights.map((text) => (
            <div
              key={text}
              className="rounded-lg border border-border/80 bg-muted/30 px-3 py-2 text-sm text-muted-foreground sm:max-w-[calc(50%-0.25rem)]"
            >
              {text}
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <SectionTitle
              title="Структура расходов площадок"
              tip="Комиссия, логистика и реклама"
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex h-3 overflow-hidden rounded-full bg-muted">
              {expenseParts.map((part) =>
                part.amount > 0 ? (
                  <div
                    key={part.label}
                    className={cn('h-full', part.tone)}
                    style={{ width: `${part.share}%` }}
                    title={`${part.label}: ${money(part.amount)}`}
                  />
                ) : null,
              )}
            </div>
            <div className="space-y-3">
              {expenseParts.map((part) => (
                <div key={part.label} className="grid grid-cols-[1fr_auto] gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-sm', part.tone)} />
                    <span>{part.label}</span>
                    <span className="text-muted-foreground">{pct(part.share)}</span>
                  </div>
                  <div className="font-mono">{money(part.amount)}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionTitle
              title="Доли в выручке"
              tip="Сколько от каждого рубля уходит в COGS и расходы МП"
            />
          </CardHeader>
          <CardContent className="space-y-3">
            <RateRow label="Себестоимость FIFO" value={rates.cogs} amount={summary.cogs} />
            <RateRow label="Комиссия" value={rates.commission} amount={summary.commission} />
            <RateRow label="Логистика" value={rates.logistics} amount={summary.logistics} />
            <RateRow label="Реклама" value={rates.advertising} amount={summary.advertising} />
            <RateRow label="Прибыль" value={summary.marginPct} amount={summary.profit} tone="positive" />
            <div className="rounded-lg border p-3 text-sm text-muted-foreground">
              На 1 ₽ выручки:{' '}
              <span className="font-mono text-foreground">{(rates.expenses / 100).toFixed(2)} ₽</span>{' '}
              расходов МП и{' '}
              <span className="font-mono text-foreground">{(rates.cogs / 100).toFixed(2)} ₽</span>{' '}
              FIFO.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Metric({
  title,
  value,
  hint,
  tone,
}: {
  title: string
  value: string
  hint: string
  tone?: 'positive' | 'warn'
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-2 text-[11px] uppercase tracking-wide text-muted-foreground">{title}</div>
        <div
          className={cn(
            'font-mono text-xl font-medium',
            tone === 'positive' && 'text-primary',
            tone === 'warn' && 'text-[hsl(var(--warning))]',
          )}
        >
          {value}
        </div>
        <div className="mt-1.5 text-xs text-muted-foreground">{hint}</div>
      </CardContent>
    </Card>
  )
}

function RateRow({
  label,
  value,
  amount,
  tone,
}: {
  label: string
  value: number
  amount: number
  tone?: 'positive'
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span>{label}</span>
        <span
          className={cn(
            'font-mono',
            tone === 'positive' && 'text-primary',
          )}
        >
          {pct(value)} · {money(amount)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            'h-full rounded-full',
            tone === 'positive' ? 'bg-primary' : 'bg-[hsl(var(--warning))]',
          )}
          style={{ width: `${Math.min(Math.abs(value), 100)}%` }}
        />
      </div>
    </div>
  )
}
