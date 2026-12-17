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
import { money, shortDate, units } from '@/lib/format'

export function InventoryTab() {
  const { summary, inventory } = useAnalytics()

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Остатки</h2>
        <span className="text-sm text-muted-foreground">{units(summary?.inventoryQty || 0)}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-1.5">
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Стоимость остатков
              </div>
              <HelpTooltip text="По закупочным ценам непроданных партий" />
            </div>
            <div className="font-mono text-xl">{money(summary?.inventoryValue || 0)}</div>
            <div className="text-xs text-muted-foreground mt-1">{units(summary?.inventoryQty || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-1.5">
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Единиц на складе
              </div>
              <HelpTooltip text="Не продано на текущий момент" />
            </div>
            <div className="font-mono text-xl">{units(summary?.inventoryQty || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-1.5">
              <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Активных партий
              </div>
              <HelpTooltip text="Партии с ненулевым остатком" />
            </div>
            <div className="font-mono text-xl">{inventory?.layers.length || 0}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {units(
                (inventory?.layers || []).reduce((s, l) => s + l.qtyRemaining, 0),
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <SectionTitle title="По товарам" tip="Агрегат остатков по товарам" />
          </CardHeader>
          <CardContent>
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
                {!(inventory?.byProduct || []).length && (
                  <TableRow>
                    <TableCell colSpan={3}>Склад пуст</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionTitle title="FIFO-слои" tip="Каждая непроданная партия отдельно" />
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Товар</TableHead>
                  <TableHead>Партия</TableHead>
                  <TableHead className="text-right">Остаток</TableHead>
                  <TableHead className="text-right">Цена</TableHead>
                  <TableHead className="text-right">Сумма</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(inventory?.layers || []).map((layer) => (
                  <TableRow key={layer.id}>
                    <TableCell>{layer.product}</TableCell>
                    <TableCell>{shortDate(layer.date)}</TableCell>
                    <TableCell className="text-right font-mono">
                      {units(layer.qtyRemaining)}
                    </TableCell>
                    <TableCell className="text-right font-mono">{money(layer.unitCost)}</TableCell>
                    <TableCell className="text-right font-mono">{money(layer.value)}</TableCell>
                  </TableRow>
                ))}
                {!(inventory?.layers || []).length && (
                  <TableRow>
                    <TableCell colSpan={5}>Нет остатков</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
