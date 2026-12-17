'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  api,
  type Inventory,
  type Marketplace,
  type MarketplaceRow,
  type Product,
  type ProductRow,
  type Receipt,
  type Sale,
  type SaleDetail,
  type Summary,
} from '@/lib/api'

export type MarketplaceFilterValue = 'all' | 'ozon' | 'wb'

type ReceiptForm = {
  productId: number
  date: string
  quantity: number
  unitCost: number
}

type SaleForm = {
  productId: number
  marketplaceId: number
  date: string
  quantity: number
  unitPrice: number
  commission: number
  logistics: number
  advertising: number
}

type AnalyticsContextValue = {
  loading: boolean
  error: string
  from: string
  to: string
  setFrom: (v: string) => void
  setTo: (v: string) => void
  clearPeriod: () => void
  marketplace: MarketplaceFilterValue
  setMarketplace: (v: MarketplaceFilterValue) => void
  summary: Summary | null
  receipts: Receipt[]
  filteredReceipts: Receipt[]
  sales: Sale[]
  inventory: Inventory | null
  byProduct: ProductRow[]
  byMarketplace: MarketplaceRow[]
  products: Product[]
  marketplaces: Marketplace[]
  detail: SaleDetail | null
  detailOpen: boolean
  receiptForm: ReceiptForm
  setReceiptForm: (patch: Partial<ReceiptForm>) => void
  resetReceiptForm: () => void
  saleForm: SaleForm
  setSaleForm: (patch: Partial<SaleForm>) => void
  resetSaleForm: () => void
  profitBreakdown: Array<{ label: string; amount: number; tone: 'neutral' | 'warn' | 'positive' }>
  load: () => Promise<void>
  openSale: (id: number) => Promise<void>
  closeDetail: () => void
  addReceipt: () => Promise<void>
  addSale: () => Promise<void>
  addProduct: (name: string) => Promise<Product>
}

const defaultReceiptForm = (): ReceiptForm => ({
  productId: 0,
  date: '2024-12-08',
  quantity: 1,
  unitCost: 900,
})

const defaultSaleForm = (): SaleForm => ({
  productId: 0,
  marketplaceId: 0,
  date: '2024-12-08',
  quantity: 1,
  unitPrice: 1500,
  commission: 100,
  logistics: 50,
  advertising: 50,
})

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null)

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [from, setFrom] = useState('2024-12-01')
  const [to, setTo] = useState('2024-12-31')
  const [marketplace, setMarketplace] = useState<MarketplaceFilterValue>('all')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [inventory, setInventory] = useState<Inventory | null>(null)
  const [byProduct, setByProduct] = useState<ProductRow[]>([])
  const [byMarketplace, setByMarketplace] = useState<MarketplaceRow[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [marketplaces, setMarketplaces] = useState<Marketplace[]>([])
  const [detail, setDetail] = useState<SaleDetail | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [receiptForm, setReceiptFormState] = useState<ReceiptForm>(defaultReceiptForm)
  const [saleForm, setSaleFormState] = useState<SaleForm>(defaultSaleForm)

  const loadSeq = useRef(0)
  const MIN_LOADING_MS = 333

  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    const startedAt = Date.now()
    setLoading(true)
    setError('')
    try {
      const period = {
        from: from || undefined,
        to: to || undefined,
        marketplace: marketplace === 'all' ? undefined : marketplace,
      }
      const [s, r, sl, inv, bp, bm, pr, mp] = await Promise.all([
        api.summary(period),
        api.receipts(),
        api.sales(period),
        api.inventory(),
        api.byProduct(period),
        api.byMarketplace(period),
        api.products(),
        api.marketplaces(),
      ])
      if (seq !== loadSeq.current) return
      setSummary(s)
      setReceipts(r)
      setSales(sl)
      setInventory(inv)
      setByProduct(bp)
      setByMarketplace(bm)
      setProducts(pr)
      setMarketplaces(mp)
      setReceiptFormState((prev) => ({
        ...prev,
        productId: prev.productId || pr[0]?.id || 0,
      }))
      setSaleFormState((prev) => ({
        ...prev,
        productId: prev.productId || pr[0]?.id || 0,
        marketplaceId: prev.marketplaceId || mp[0]?.id || 0,
      }))
    } catch (e) {
      if (seq !== loadSeq.current) return
      setError(e instanceof Error ? e.message : 'Ошибка загрузки')
    } finally {
      const elapsed = Date.now() - startedAt
      const wait = Math.max(0, MIN_LOADING_MS - elapsed)
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
      if (seq === loadSeq.current) setLoading(false)
    }
  }, [from, to, marketplace])

  const clearPeriod = useCallback(() => {
    setFrom('')
    setTo('')
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filteredReceipts = useMemo(
    () =>
      receipts.filter((r) => {
        if (from && r.date < from) return false
        if (to && r.date > to) return false
        return true
      }),
    [receipts, from, to],
  )

  const profitBreakdown = useMemo(() => {
    if (!summary) return []
    return [
      { label: 'Выручка', amount: summary.revenue, tone: 'neutral' as const },
      { label: 'Себестоимость FIFO', amount: -summary.cogs, tone: 'warn' as const },
      { label: 'Комиссии', amount: -summary.commission, tone: 'warn' as const },
      { label: 'Логистика', amount: -summary.logistics, tone: 'warn' as const },
      { label: 'Реклама', amount: -summary.advertising, tone: 'warn' as const },
      { label: 'Прибыль', amount: summary.profit, tone: 'positive' as const },
    ]
  }, [summary])

  const openSale = useCallback(async (id: number) => {
    const d = await api.saleDetail(id)
    setDetail(d)
    setDetailOpen(true)
  }, [])

  const closeDetail = useCallback(() => setDetailOpen(false), [])

  const resetReceiptForm = useCallback(() => {
    setReceiptFormState({
      ...defaultReceiptForm(),
      productId: products[0]?.id || 0,
    })
  }, [products])

  const resetSaleForm = useCallback(() => {
    setSaleFormState({
      ...defaultSaleForm(),
      productId: products[0]?.id || 0,
      marketplaceId: marketplaces[0]?.id || 0,
    })
  }, [products, marketplaces])

  const addReceipt = useCallback(async () => {
    setError('')
    try {
      await api.createReceipt({
        productId: Number(receiptForm.productId),
        date: receiptForm.date,
        quantity: Number(receiptForm.quantity),
        unitCost: Number(receiptForm.unitCost),
      })
      resetReceiptForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось добавить поступление')
      throw e
    }
  }, [receiptForm, load, resetReceiptForm])

  const addSale = useCallback(async () => {
    setError('')
    try {
      await api.createSale({
        productId: Number(saleForm.productId),
        marketplaceId: Number(saleForm.marketplaceId),
        date: saleForm.date,
        quantity: Number(saleForm.quantity),
        unitPrice: Number(saleForm.unitPrice),
        commission: Number(saleForm.commission),
        logistics: Number(saleForm.logistics),
        advertising: Number(saleForm.advertising),
      })
      resetSaleForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось добавить продажу')
      throw e
    }
  }, [saleForm, load, resetSaleForm])

  const addProduct = useCallback(async (name: string) => {
    setError('')
    try {
      const product = await api.createProduct({ name })
      setProducts((prev) =>
        [...prev, product].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
      )
      return product
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось добавить товар')
      throw e
    }
  }, [])

  const value: AnalyticsContextValue = {
    loading,
    error,
    from,
    to,
    setFrom,
    setTo,
    clearPeriod,
    marketplace,
    setMarketplace: (v) => setMarketplace(v),
    summary,
    receipts,
    filteredReceipts,
    sales,
    inventory,
    byProduct,
    byMarketplace,
    products,
    marketplaces,
    detail,
    detailOpen,
    receiptForm,
    setReceiptForm: (patch) => setReceiptFormState((prev) => ({ ...prev, ...patch })),
    resetReceiptForm,
    saleForm,
    setSaleForm: (patch) => setSaleFormState((prev) => ({ ...prev, ...patch })),
    resetSaleForm,
    profitBreakdown,
    load,
    openSale,
    closeDetail,
    addReceipt,
    addSale,
    addProduct,
  }

  return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>
}

export function useAnalytics() {
  const ctx = useContext(AnalyticsContext)
  if (!ctx) throw new Error('useAnalytics must be used within AnalyticsProvider')
  return ctx
}
