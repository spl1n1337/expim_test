'use client'

import { useMemo, useState } from 'react'
import { useAnalytics } from '@/components/analytics-provider'
import { ProductPicker } from '@/components/product-picker'
import { SectionTitle } from '@/components/section-title'
import { UnsavedAlert } from '@/components/unsaved-alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { DatePicker } from '@/components/ui/date-picker'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useUnsavedGuard } from '@/hooks/use-unsaved-guard'
import { money, shortDate, units } from '@/lib/format'

export function ReceiptsTab() {
  const {
    filteredReceipts,
    products,
    receiptForm,
    setReceiptForm,
    resetReceiptForm,
    addReceipt,
  } = useAnalytics()

  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [baseline, setBaseline] = useState(() => JSON.stringify(receiptForm))

  const dirty = useMemo(
    () => open && JSON.stringify(receiptForm) !== baseline,
    [open, receiptForm, baseline],
  )

  const guard = useUnsavedGuard(dirty)
  const totalQty = filteredReceipts.reduce((s, r) => s + r.quantity, 0)
  const remainingQty = filteredReceipts.reduce((s, r) => s + r.qtyRemaining, 0)

  const closeDrawer = () => {
    setOpen(false)
    resetReceiptForm()
  }

  const openDrawer = () => {
    const next = {
      productId: products[0]?.id || receiptForm.productId,
      date: '2024-12-08',
      quantity: 1,
      unitCost: 900,
    }
    setReceiptForm(next)
    setBaseline(JSON.stringify(next))
    setOpen(true)
  }

  const handleOpenChange = (next: boolean) => {
    if (next) {
      openDrawer()
      return
    }
    guard.requestClose(closeDrawer)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold tracking-tight">Поступления</h2>
          <span className="text-sm text-muted-foreground">
            закупки {units(totalQty)} · осталось {units(remainingQty)}
          </span>
        </div>
        <Button onClick={openDrawer}>Добавить поступление</Button>
      </div>

      <Card>
        <CardHeader>
          <SectionTitle
            title="Список поступлений"
            tip="Закупки формируют FIFO-партии. Фильтр периода применяется к дате закупки."
          />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Товар</TableHead>
                <TableHead className="text-right">Кол-во</TableHead>
                <TableHead className="text-right">Цена закупки</TableHead>
                <TableHead className="text-right">Сумма</TableHead>
                <TableHead className="text-right">Осталось</TableHead>
                <TableHead className="text-right">В остатках</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredReceipts.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{shortDate(r.date)}</TableCell>
                  <TableCell>{r.product}</TableCell>
                  <TableCell className="text-right font-mono">{units(r.quantity)}</TableCell>
                  <TableCell className="text-right font-mono">{money(r.unitCost)}</TableCell>
                  <TableCell className="text-right font-mono">{money(r.totalCost)}</TableCell>
                  <TableCell className="text-right font-mono">{units(r.qtyRemaining)}</TableCell>
                  <TableCell className="text-right font-mono">
                    {money(r.qtyRemaining * r.unitCost)}
                  </TableCell>
                </TableRow>
              ))}
              {!filteredReceipts.length && (
                <TableRow>
                  <TableCell colSpan={7}>
                    Нет поступлений за выбранный период
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Добавить поступление</DrawerTitle>
            <DrawerDescription>
              Новая партия сразу участвует в FIFO при пересчёте
            </DrawerDescription>
          </DrawerHeader>
          <form
            className="grid gap-3 px-4 pb-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              setSaving(true)
              void addReceipt()
                .then(() => setOpen(false))
                .finally(() => setSaving(false))
            }}
          >
            <ProductPicker
              value={receiptForm.productId}
              onChange={(productId) => setReceiptForm({ productId })}
            />
            <div className="space-y-2">
              <Label>Дата</Label>
              <DatePicker
                value={receiptForm.date}
                onChange={(date) => setReceiptForm({ date })}
              />
            </div>
            <div className="space-y-2">
              <Label>Количество, ед.</Label>
              <Input
                type="number"
                min={1}
                value={receiptForm.quantity}
                onChange={(e) => setReceiptForm({ quantity: Number(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Цена закупки</Label>
              <Input
                type="number"
                min={0}
                value={receiptForm.unitCost}
                onChange={(e) => setReceiptForm({ unitCost: Number(e.target.value) })}
                required
              />
            </div>
            <DrawerFooter className="col-span-full px-0">
              <Button type="submit" disabled={saving}>
                {saving ? 'Сохранение…' : 'Сохранить поступление'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                Отмена
              </Button>
            </DrawerFooter>
          </form>
        </DrawerContent>
      </Drawer>

      <UnsavedAlert
        open={guard.confirmOpen}
        onOpenChange={guard.setConfirmOpen}
        onConfirm={guard.confirmDiscard}
        onCancel={guard.cancelDiscard}
      />
    </div>
  )
}
