'use client'

import { useMemo, useState } from 'react'
import { useAnalytics } from '@/components/analytics-provider'
import { ProductPicker } from '@/components/product-picker'
import { SectionTitle } from '@/components/section-title'
import { UnsavedAlert } from '@/components/unsaved-alert'
import { Badge } from '@/components/ui/badge'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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

export function SalesTab() {
  const {
    sales,
    products,
    marketplaces,
    saleForm,
    setSaleForm,
    resetSaleForm,
    addSale,
    openSale,
  } = useAnalytics()

  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [baseline, setBaseline] = useState(() => JSON.stringify(saleForm))

  const dirty = useMemo(
    () => open && JSON.stringify(saleForm) !== baseline,
    [open, saleForm, baseline],
  )

  const guard = useUnsavedGuard(dirty)
  const totalQty = sales.reduce((s, x) => s + x.quantity, 0)

  const closeDrawer = () => {
    setOpen(false)
    resetSaleForm()
  }

  const openDrawer = () => {
    resetSaleForm()
    // baseline after reset via next tick values — capture current defaults
    const next = {
      ...saleForm,
      productId: products[0]?.id || saleForm.productId,
      marketplaceId: marketplaces[0]?.id || saleForm.marketplaceId,
      date: '2024-12-08',
      quantity: 1,
      unitPrice: 1500,
      commission: 100,
      logistics: 50,
      advertising: 50,
    }
    setSaleForm(next)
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
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-semibold tracking-tight">Продажи</h2>
          <span className="text-sm text-muted-foreground">{units(totalQty)}</span>
        </div>
        <Button onClick={openDrawer}>Добавить продажу</Button>
      </div>

      <Card>
        <CardHeader>
          <SectionTitle
            title="Список продаж"
            tip="Нажмите строку, чтобы увидеть FIFO-партии и финансовые операции. Период и площадка — из фильтров в шапке."
          />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Площадка</TableHead>
                <TableHead>Товар</TableHead>
                <TableHead className="text-right">Кол-во</TableHead>
                <TableHead className="text-right">Выручка</TableHead>
                <TableHead className="text-right">Себестоимость</TableHead>
                <TableHead className="text-right">Расходы</TableHead>
                <TableHead className="text-right">Прибыль</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sales.map((s) => {
                const expenses = s.commission + s.logistics + s.advertising
                const profit = s.revenue - s.cogs - expenses
                return (
                  <TableRow
                    key={s.id}
                    className="cursor-pointer"
                    onClick={() => void openSale(s.id)}
                  >
                    <TableCell>{shortDate(s.date)}</TableCell>
                    <TableCell>
                      <Badge variant={s.marketplaceCode === 'wb' ? 'wb' : 'ozon'}>
                        {s.marketplace}
                      </Badge>
                    </TableCell>
                    <TableCell>{s.product}</TableCell>
                    <TableCell className="text-right font-mono">{units(s.quantity)}</TableCell>
                    <TableCell className="text-right font-mono">{money(s.revenue)}</TableCell>
                    <TableCell className="text-right font-mono">{money(s.cogs)}</TableCell>
                    <TableCell className="text-right font-mono">{money(expenses)}</TableCell>
                    <TableCell className="text-right font-mono">{money(profit)}</TableCell>
                  </TableRow>
                )
              })}
              {!sales.length && (
                <TableRow>
                  <TableCell colSpan={8}>
                    Нет продаж за выбранный период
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
            <DrawerTitle>Добавить продажу</DrawerTitle>
            <DrawerDescription>
              После сохранения FIFO и показатели пересчитаются автоматически
            </DrawerDescription>
          </DrawerHeader>
          <form
            className="grid gap-3 px-4 pb-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              setSaving(true)
              void addSale()
                .then(() => setOpen(false))
                .finally(() => setSaving(false))
            }}
          >
            <ProductPicker
              value={saleForm.productId}
              onChange={(productId) => setSaleForm({ productId })}
            />
            <div className="space-y-2">
              <Label>Площадка</Label>
              <Select
                value={String(saleForm.marketplaceId || '')}
                onValueChange={(v) => setSaleForm({ marketplaceId: Number(v) })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Площадка" />
                </SelectTrigger>
                <SelectContent>
                  {marketplaces.map((m) => (
                    <SelectItem key={m.id} value={String(m.id)}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Дата</Label>
              <DatePicker value={saleForm.date} onChange={(date) => setSaleForm({ date })} />
            </div>
            <div className="space-y-2">
              <Label>Количество, ед.</Label>
              <Input
                type="number"
                min={1}
                value={saleForm.quantity}
                onChange={(e) => setSaleForm({ quantity: Number(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Цена продажи</Label>
              <Input
                type="number"
                min={0}
                value={saleForm.unitPrice}
                onChange={(e) => setSaleForm({ unitPrice: Number(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Комиссия</Label>
              <Input
                type="number"
                min={0}
                value={saleForm.commission}
                onChange={(e) => setSaleForm({ commission: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Логистика</Label>
              <Input
                type="number"
                min={0}
                value={saleForm.logistics}
                onChange={(e) => setSaleForm({ logistics: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Реклама</Label>
              <Input
                type="number"
                min={0}
                value={saleForm.advertising}
                onChange={(e) => setSaleForm({ advertising: Number(e.target.value) })}
              />
            </div>
            <DrawerFooter className="col-span-full px-0">
              <Button type="submit" disabled={saving}>
                {saving ? 'Сохранение…' : 'Сохранить продажу'}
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
