import { clearSession, getToken } from '@/lib/auth-storage'

const BASE = '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  })
  if (res.status === 401 && typeof window !== 'undefined') {
    clearSession()
    if (!window.location.pathname.startsWith('/login')) {
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
    }
  }
  if (!res.ok) {
    const text = await res.text()
    let message = text || res.statusText
    try {
      const json = JSON.parse(text) as { message?: string | string[] }
      if (Array.isArray(json.message)) message = json.message.join(', ')
      else if (json.message) message = json.message
    } catch {
      /* plain text */
    }
    throw new Error(message)
  }
  return res.json()
}

export interface Period {
  from?: string
  to?: string
  marketplace?: string
}

function qs(p: Period) {
  const params = new URLSearchParams()
  if (p.from) params.set('from', p.from)
  if (p.to) params.set('to', p.to)
  if (p.marketplace && p.marketplace !== 'all') params.set('marketplace', p.marketplace)
  const s = params.toString()
  return s ? `?${s}` : ''
}

export const api = {
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: { id: number; email: string; displayName: string } }>(
      `/auth/login`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  me: () =>
    request<{ id: number; email: string; displayName: string }>(`/auth/me`),
  summary: (p: Period = {}) => request<Summary>(`/summary${qs(p)}`),
  receipts: () => request<Receipt[]>(`/receipts`),
  sales: (p: Period = {}) => request<Sale[]>(`/sales${qs(p)}`),
  inventory: () => request<Inventory>(`/inventory`),
  byProduct: (p: Period = {}) => request<ProductRow[]>(`/by-product${qs(p)}`),
  byMarketplace: (p: Period = {}) =>
    request<MarketplaceRow[]>(`/by-marketplace${qs(p)}`),
  saleDetail: (id: number) => request<SaleDetail>(`/sales/${id}/detail`),
  products: () => request<Product[]>(`/products`),
  createProduct: (body: { name: string; sku?: string }) =>
    request<Product>(`/products`, { method: 'POST', body: JSON.stringify(body) }),
  marketplaces: () => request<Marketplace[]>(`/marketplaces`),
  createReceipt: (body: {
    productId: number
    date: string
    quantity: number
    unitCost: number
  }) => request('/receipts', { method: 'POST', body: JSON.stringify(body) }),
  createSale: (body: Record<string, number | string>) =>
    request('/sales', { method: 'POST', body: JSON.stringify(body) }),
}

export interface Summary {
  soldQty: number
  revenue: number
  cogs: number
  commission: number
  logistics: number
  advertising: number
  totalExpenses: number
  profit: number
  marginPct: number
  inventoryValue: number
  inventoryQty: number
}

export interface Receipt {
  id: number
  date: string
  product: string
  productId: number
  quantity: number
  unitCost: number
  qtyRemaining: number
  totalCost: number
}

export interface Sale {
  id: number
  date: string
  marketplace: string
  marketplaceCode: string
  product: string
  productId: number
  quantity: number
  unitPrice: number
  revenue: number
  commission: number
  logistics: number
  advertising: number
  cogs: number
}

export interface Inventory {
  byProduct: Array<{ productId: number; product: string; qty: number; value: number }>
  layers: Array<{
    id: number
    product: string
    date: string
    unitCost: number
    qtyRemaining: number
    value: number
  }>
  totalValue: number
  totalQty: number
}

export interface ProductRow {
  productId: number
  product: string
  quantity: number
  revenue: number
  cogs: number
  expenses: number
  profit: number
  marginPct: number
}

export interface MarketplaceRow {
  marketplaceId: number
  marketplace: string
  marketplaceCode: string
  quantity: number
  revenue: number
  cogs: number
  commission: number
  logistics: number
  advertising: number
  expenses: number
  profit: number
  marginPct: number
}

export interface SaleDetail {
  sale: Sale
  allocations: Array<{
    receiptId: number
    receiptDate: string
    quantity: number
    unitCost: number
    cogs: number
  }>
  cogs: number
  expenses: number
  profit: number
  ledger: Array<{ type: string; amount: number; date: string }>
}

export interface Product {
  id: number
  sku: string
  name: string
}

export interface Marketplace {
  id: number
  code: string
  name: string
}
