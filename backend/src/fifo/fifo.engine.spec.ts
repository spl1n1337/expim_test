import { applyFifo, inventoryValue, ReceiptLot, SaleOrder } from './fifo.engine';

describe('FIFO engine', () => {
  const lots: ReceiptLot[] = [
    {
      id: 1,
      productId: 1,
      receiptDate: '2024-12-01',
      quantity: 1,
      unitCost: 800,
      qtyRemaining: 1,
    },
    {
      id: 2,
      productId: 1,
      receiptDate: '2024-12-03',
      quantity: 3,
      unitCost: 1000,
      qtyRemaining: 3,
    },
    {
      id: 3,
      productId: 2,
      receiptDate: '2024-12-04',
      quantity: 5,
      unitCost: 600,
      qtyRemaining: 5,
    },
  ];

  const sales: SaleOrder[] = [
    { id: 10, productId: 1, saleDate: '2024-12-05', quantity: 2 },
    { id: 11, productId: 1, saleDate: '2024-12-06', quantity: 1 },
    { id: 12, productId: 2, saleDate: '2024-12-07', quantity: 2 },
  ];

  it('allocates COGS by FIFO across multiple purchase prices', () => {
    const result = applyFifo(lots, sales);

    expect(result.cogsBySale.get(10)).toBe(1800); // 1*800 + 1*1000
    expect(result.cogsBySale.get(11)).toBe(1000); // 1*1000
    expect(result.cogsBySale.get(12)).toBe(1200); // 2*600
    expect(result.insufficientStock).toHaveLength(0);

    expect(result.allocations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          saleId: 10,
          receiptId: 1,
          quantity: 1,
          unitCost: 800,
          cogs: 800,
        }),
        expect.objectContaining({
          saleId: 10,
          receiptId: 2,
          quantity: 1,
          unitCost: 1000,
          cogs: 1000,
        }),
        expect.objectContaining({
          saleId: 11,
          receiptId: 2,
          quantity: 1,
          unitCost: 1000,
          cogs: 1000,
        }),
      ]),
    );
  });

  it('computes remaining inventory value after sales', () => {
    const result = applyFifo(lots, sales);
    const inv = inventoryValue(lots, result.updatedLots);

    const a = inv.find((i) => i.productId === 1);
    const b = inv.find((i) => i.productId === 2);

    expect(a).toEqual({ productId: 1, qty: 1, value: 1000 });
    expect(b).toEqual({ productId: 2, qty: 3, value: 1800 });
  });

  it('matches EXPIM demo P&L: COGS 4000, profit 1610, inventory 2800', () => {
    const result = applyFifo(lots, sales);
    const revenue = 2 * 1500 + 1 * 1500 + 2 * 1200;
    const cogs = [...result.cogsBySale.values()].reduce((s, v) => s + v, 0);
    const expenses = 300 + 100 + 150 + 150 + 50 + 100 + 240 + 120 + 80;
    const profit = revenue - cogs - expenses;
    const inv = inventoryValue(lots, result.updatedLots);
    const inventoryValueTotal = inv.reduce((s, row) => s + row.value, 0);

    expect(revenue).toBe(6900);
    expect(cogs).toBe(4000);
    expect(expenses).toBe(1290);
    expect(profit).toBe(1610);
    expect(inventoryValueTotal).toBe(2800);
  });

  it('reports insufficient stock when sales exceed receipts', () => {
    const oversized: SaleOrder[] = [
      { id: 99, productId: 1, saleDate: '2024-12-10', quantity: 10 },
    ];
    const result = applyFifo(lots, oversized);

    expect(result.insufficientStock).toEqual([{ saleId: 99, missing: 6 }]);
    expect(result.cogsBySale.get(99)).toBe(3800); // 1*800 + 3*1000 of available stock
  });
});
