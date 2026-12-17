/**
 * Pure FIFO engine — no DB dependency, easy to unit-test.
 * Allocates sale quantities against receipt lots ordered by (date ASC, id ASC).
 */

export interface ReceiptLot {
  id: number;
  productId: number;
  receiptDate: string;
  quantity: number;
  unitCost: number;
  qtyRemaining: number;
}

export interface SaleOrder {
  id: number;
  productId: number;
  saleDate: string;
  quantity: number;
}

export interface FifoAllocation {
  saleId: number;
  receiptId: number;
  quantity: number;
  unitCost: number;
  cogs: number;
}

export interface FifoResult {
  allocations: FifoAllocation[];
  updatedLots: Map<number, number>; // receiptId -> qtyRemaining
  cogsBySale: Map<number, number>;
  insufficientStock: Array<{ saleId: number; missing: number }>;
}

export function applyFifo(
  lots: ReceiptLot[],
  sales: SaleOrder[],
): FifoResult {
  // Working copy of remaining qty per lot
  const remaining = new Map<number, number>();
  for (const lot of lots) {
    remaining.set(lot.id, lot.qtyRemaining);
  }

  // Group lots by product, keep insertion order (already sorted by caller)
  const lotsByProduct = new Map<number, ReceiptLot[]>();
  for (const lot of lots) {
    const list = lotsByProduct.get(lot.productId) ?? [];
    list.push(lot);
    lotsByProduct.set(lot.productId, list);
  }

  const allocations: FifoAllocation[] = [];
  const cogsBySale = new Map<number, number>();
  const insufficientStock: Array<{ saleId: number; missing: number }> = [];

  const sortedSales = [...sales].sort((a, b) => {
    if (a.saleDate !== b.saleDate) return a.saleDate.localeCompare(b.saleDate);
    return a.id - b.id;
  });

  for (const sale of sortedSales) {
    let need = sale.quantity;
    let cogs = 0;
    const productLots = lotsByProduct.get(sale.productId) ?? [];

    for (const lot of productLots) {
      if (need <= 0) break;
      const avail = remaining.get(lot.id) ?? 0;
      if (avail <= 0) continue;

      const take = Math.min(avail, need);
      remaining.set(lot.id, avail - take);
      need -= take;
      const lineCogs = take * lot.unitCost;
      cogs += lineCogs;
      allocations.push({
        saleId: sale.id,
        receiptId: lot.id,
        quantity: take,
        unitCost: lot.unitCost,
        cogs: lineCogs,
      });
    }

    cogsBySale.set(sale.id, cogs);
    if (need > 0) {
      insufficientStock.push({ saleId: sale.id, missing: need });
    }
  }

  return { allocations, updatedLots: remaining, cogsBySale, insufficientStock };
}

export function inventoryValue(
  lots: ReceiptLot[],
  remaining: Map<number, number>,
): { productId: number; qty: number; value: number }[] {
  const byProduct = new Map<number, { qty: number; value: number }>();

  for (const lot of lots) {
    const qty = remaining.get(lot.id) ?? 0;
    if (qty <= 0) continue;
    const cur = byProduct.get(lot.productId) ?? { qty: 0, value: 0 };
    cur.qty += qty;
    cur.value += qty * lot.unitCost;
    byProduct.set(lot.productId, cur);
  }

  return [...byProduct.entries()].map(([productId, v]) => ({
    productId,
    qty: v.qty,
    value: v.value,
  }));
}
