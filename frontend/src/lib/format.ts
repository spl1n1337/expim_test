export function money(n: number | null | undefined): string {
  const v = Number(n ?? 0)
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(v)
}

export function pct(n: number | null | undefined): string {
  return `${Number(n ?? 0).toFixed(1)}%`
}

export function units(n: number | null | undefined): string {
  const v = Number(n ?? 0)
  return `${new Intl.NumberFormat('ru-RU').format(v)} ед.`
}

export function shortDate(iso: string): string {
  if (!iso) return '—'
  const [, m, d] = iso.split('-')
  return `${d}.${m}`
}

export function operationTypeRu(type: string): string {
  const map: Record<string, string> = {
    revenue: 'Выручка',
    cogs: 'Себестоимость FIFO',
    expense_commission: 'Комиссия',
    expense_logistics: 'Логистика',
    expense_advertising: 'Реклама',
  }
  return map[type] ?? type
}
