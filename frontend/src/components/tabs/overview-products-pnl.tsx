'use client'

import { useAnalytics } from '@/components/analytics-provider'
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

export function OverviewProductsPnl() {
  const { byProduct } = useAnalytics()

  return (
    <Card>
      <CardHeader>
        <SectionTitle
          title="P&L по товарам"
          tip="Выручка, FIFO, расходы, прибыль и маржа по каждому товару"
        />
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Товар</TableHead>
              <TableHead className="text-right">Ед.</TableHead>
              <TableHead className="text-right">Выручка</TableHead>
              <TableHead className="text-right">FIFO</TableHead>
              <TableHead className="text-right">Расходы</TableHead>
              <TableHead className="text-right">Прибыль</TableHead>
              <TableHead className="text-right">Маржа</TableHead>
              <TableHead className="text-right">Прибыль/ед.</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {byProduct.map((row) => (
              <TableRow key={row.productId}>
                <TableCell className="font-medium">{row.product}</TableCell>
                <TableCell className="text-right font-mono">{units(row.quantity)}</TableCell>
                <TableCell className="text-right font-mono">{money(row.revenue)}</TableCell>
                <TableCell className="text-right font-mono">{money(row.cogs)}</TableCell>
                <TableCell className="text-right font-mono">{money(row.expenses)}</TableCell>
                <TableCell className="text-right font-mono text-primary">
                  {money(row.profit)}
                </TableCell>
                <TableCell className="text-right font-mono">{pct(row.marginPct)}</TableCell>
                <TableCell className="text-right font-mono">
                  {money(row.quantity ? row.profit / row.quantity : 0)}
                </TableCell>
              </TableRow>
            ))}
            {byProduct.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-muted-foreground">
                  Нет данных за период
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
