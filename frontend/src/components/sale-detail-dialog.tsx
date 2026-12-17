'use client'

import { useAnalytics } from '@/components/analytics-provider'
import { SectionTitle } from '@/components/section-title'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { money, operationTypeRu, shortDate, units } from '@/lib/format'

export function SaleDetailDialog() {
  const { detail, detailOpen, closeDetail } = useAnalytics()
  if (!detail) return null

  return (
    <Dialog open={detailOpen} onOpenChange={(open) => !open && closeDetail()}>
      <DialogContent>
        <DialogHeader>
          <DialogDescription className="text-primary uppercase tracking-wider text-xs font-semibold">
            Детализация расчёта
          </DialogDescription>
          <DialogTitle>
            {detail.sale.product} · {detail.sale.marketplace} · {shortDate(detail.sale.date)} ·{' '}
            {units(detail.sale.quantity)}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-3">
              <div className="text-xs text-muted-foreground uppercase">Выручка</div>
              <div className="font-mono text-lg mt-1">{money(detail.sale.revenue)}</div>
              <div className="text-xs text-muted-foreground mt-1">{units(detail.sale.quantity)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-xs text-muted-foreground uppercase">Себестоимость FIFO</div>
              <div className="font-mono text-lg mt-1">{money(detail.cogs)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-xs text-muted-foreground uppercase">Расходы МП</div>
              <div className="font-mono text-lg mt-1 text-[hsl(var(--warning))]">
                {money(detail.expenses)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-xs text-muted-foreground uppercase">Прибыль</div>
              <div className="font-mono text-lg mt-1 text-primary">{money(detail.profit)}</div>
            </CardContent>
          </Card>
        </div>

        <div>
          <SectionTitle
            as="h4"
            className="mb-3"
            title="Списание партий (FIFO)"
            tip="Из каких закупок собрана себестоимость этой продажи"
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Партия</TableHead>
                <TableHead className="text-right">Кол-во</TableHead>
                <TableHead className="text-right">Себест.</TableHead>
                <TableHead className="text-right">Сумма</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {detail.allocations.map((a, i) => (
                <TableRow key={i}>
                  <TableCell>
                    #{a.receiptId} от {shortDate(a.receiptDate)}
                  </TableCell>
                  <TableCell className="text-right font-mono">{units(a.quantity)}</TableCell>
                  <TableCell className="text-right font-mono">{money(a.unitCost)}</TableCell>
                  <TableCell className="text-right font-mono">{money(a.cogs)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div>
          <SectionTitle
            as="h4"
            className="mb-3"
            title="Финансовые операции"
            tip="Проводки, из которых собран показатель"
          />
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Тип</TableHead>
                <TableHead>Дата</TableHead>
                <TableHead className="text-right">Сумма</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {detail.ledger.map((op, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Badge variant="outline">{operationTypeRu(op.type)}</Badge>
                  </TableCell>
                  <TableCell>{shortDate(op.date)}</TableCell>
                  <TableCell className="text-right font-mono">{money(op.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  )
}
