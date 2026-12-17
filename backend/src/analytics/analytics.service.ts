import {
  BadRequestException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import {
  applyFifo,
  inventoryValue,
  ReceiptLot,
  SaleOrder,
} from '../fifo/fifo.engine';

export interface PeriodFilter {
  from?: string;
  to?: string;
  /** Marketplace code: ozon | wb | undefined (all) */
  marketplace?: string;
}

@Injectable()
export class AnalyticsService implements OnModuleInit {
  constructor(private readonly database: DatabaseService) {}

  onModuleInit() {
    // Recalculate FIFO after DB seed
    this.recalculateFifo();
  }

  private get db() {
    return this.database.db;
  }

  /** Full FIFO rebuild from all receipts/sales — supports backdated marketplace updates */
  recalculateFifo() {
    const lots = this.db
      .prepare(
        `SELECT id, product_id AS productId, receipt_date AS receiptDate,
                quantity, unit_cost AS unitCost, quantity AS qtyRemaining
         FROM receipts
         ORDER BY receipt_date ASC, id ASC`,
      )
      .all() as ReceiptLot[];

    const sales = this.db
      .prepare(
        `SELECT id, product_id AS productId, sale_date AS saleDate, quantity
         FROM sales
         ORDER BY sale_date ASC, id ASC`,
      )
      .all() as SaleOrder[];

    // Reset remaining to full quantity before re-apply
    this.db.prepare('UPDATE receipts SET qty_remaining = quantity').run();
    this.db.prepare('DELETE FROM fifo_allocations').run();
    this.db
      .prepare(
        `DELETE FROM financial_operations
         WHERE operation_type IN ('cogs', 'revenue', 'expense_commission', 'expense_logistics', 'expense_advertising')`,
      )
      .run();

    const result = applyFifo(
      lots.map((l) => ({ ...l, qtyRemaining: l.quantity })),
      sales,
    );

    const updateLot = this.db.prepare(
      'UPDATE receipts SET qty_remaining = ? WHERE id = ?',
    );
    const insertAlloc = this.db.prepare(
      `INSERT INTO fifo_allocations (sale_id, receipt_id, quantity, unit_cost, cogs)
       VALUES (?, ?, ?, ?, ?)`,
    );
    const insertFin = this.db.prepare(
      `INSERT INTO financial_operations
         (operation_type, ref_type, ref_id, product_id, marketplace_id, operation_date, amount, meta_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const saleMeta = this.db
      .prepare(
        `SELECT s.id, s.product_id, s.marketplace_id, s.sale_date, s.quantity, s.unit_price,
                e.commission, e.logistics, e.advertising
         FROM sales s
         LEFT JOIN sale_expenses e ON e.sale_id = s.id`,
      )
      .all() as Array<{
      id: number;
      product_id: number;
      marketplace_id: number;
      sale_date: string;
      quantity: number;
      unit_price: number;
      commission: number;
      logistics: number;
      advertising: number;
    }>;

    const tx = this.db.transaction(() => {
      for (const [receiptId, qty] of result.updatedLots) {
        updateLot.run(qty, receiptId);
      }
      for (const a of result.allocations) {
        insertAlloc.run(a.saleId, a.receiptId, a.quantity, a.unitCost, a.cogs);
      }
      for (const s of saleMeta) {
        const revenue = s.quantity * s.unit_price;
        const cogs = result.cogsBySale.get(s.id) ?? 0;
        insertFin.run(
          'revenue',
          'sale',
          s.id,
          s.product_id,
          s.marketplace_id,
          s.sale_date,
          revenue,
          null,
        );
        insertFin.run(
          'cogs',
          'sale',
          s.id,
          s.product_id,
          s.marketplace_id,
          s.sale_date,
          -cogs,
          null,
        );
        if (s.commission) {
          insertFin.run(
            'expense_commission',
            'sale',
            s.id,
            s.product_id,
            s.marketplace_id,
            s.sale_date,
            -s.commission,
            null,
          );
        }
        if (s.logistics) {
          insertFin.run(
            'expense_logistics',
            'sale',
            s.id,
            s.product_id,
            s.marketplace_id,
            s.sale_date,
            -s.logistics,
            null,
          );
        }
        if (s.advertising) {
          insertFin.run(
            'expense_advertising',
            'sale',
            s.id,
            s.product_id,
            s.marketplace_id,
            s.sale_date,
            -s.advertising,
            null,
          );
        }
      }
    });
    tx();

    return {
      allocations: result.allocations.length,
      insufficientStock: result.insufficientStock,
    };
  }

  getReceipts() {
    return this.db
      .prepare(
        `SELECT r.id, r.receipt_date AS date, p.name AS product, p.id AS productId,
                r.quantity, r.unit_cost AS unitCost, r.qty_remaining AS qtyRemaining,
                (r.quantity * r.unit_cost) AS totalCost
         FROM receipts r
         JOIN products p ON p.id = r.product_id
         ORDER BY r.receipt_date, r.id`,
      )
      .all();
  }

  getSales(filter: PeriodFilter = {}) {
    let sql = `
      SELECT s.id, s.sale_date AS date, m.name AS marketplace, m.code AS marketplaceCode,
             p.name AS product, p.id AS productId, s.quantity, s.unit_price AS unitPrice,
             (s.quantity * s.unit_price) AS revenue,
             COALESCE(e.commission, 0) AS commission,
             COALESCE(e.logistics, 0) AS logistics,
             COALESCE(e.advertising, 0) AS advertising,
             COALESCE(f.cogs, 0) AS cogs
      FROM sales s
      JOIN products p ON p.id = s.product_id
      JOIN marketplaces m ON m.id = s.marketplace_id
      LEFT JOIN sale_expenses e ON e.sale_id = s.id
      LEFT JOIN (
        SELECT sale_id, SUM(cogs) AS cogs FROM fifo_allocations GROUP BY sale_id
      ) f ON f.sale_id = s.id
      WHERE 1=1`;
    const params: string[] = [];
    if (filter.from) {
      sql += ' AND s.sale_date >= ?';
      params.push(filter.from);
    }
    if (filter.to) {
      sql += ' AND s.sale_date <= ?';
      params.push(filter.to);
    }
    if (filter.marketplace) {
      sql += ' AND m.code = ?';
      params.push(filter.marketplace);
    }
    sql += ' ORDER BY s.sale_date, s.id';
    return this.db.prepare(sql).all(...params);
  }

  getInventory() {
    const lots = this.db
      .prepare(
        `SELECT id, product_id AS productId, receipt_date AS receiptDate,
                quantity, unit_cost AS unitCost, qty_remaining AS qtyRemaining
         FROM receipts ORDER BY receipt_date, id`,
      )
      .all() as ReceiptLot[];

    const remaining = new Map(lots.map((l) => [l.id, l.qtyRemaining]));
    const values = inventoryValue(lots, remaining);
    const products = this.db
      .prepare('SELECT id, name FROM products')
      .all() as Array<{ id: number; name: string }>;

    const layers = this.db
      .prepare(
        `SELECT r.id, p.name AS product, r.receipt_date AS date, r.unit_cost AS unitCost,
                r.qty_remaining AS qtyRemaining, (r.qty_remaining * r.unit_cost) AS value
         FROM receipts r
         JOIN products p ON p.id = r.product_id
         WHERE r.qty_remaining > 0
         ORDER BY p.name, r.receipt_date`,
      )
      .all();

    return {
      byProduct: values.map((v) => ({
        productId: v.productId,
        product: products.find((p) => p.id === v.productId)?.name ?? '',
        qty: v.qty,
        value: v.value,
      })),
      layers,
      totalValue: values.reduce((s, v) => s + v.value, 0),
      totalQty: values.reduce((s, v) => s + v.qty, 0),
    };
  }

  /**
   * Key reporting SQL — used for dashboard summary.
   * Joins sales + expenses + FIFO COGS, aggregable by period / product / marketplace.
   */
  getSummary(filter: PeriodFilter = {}) {
    const sql = `
      SELECT
        COALESCE(SUM(s.quantity), 0) AS soldQty,
        COALESCE(SUM(s.quantity * s.unit_price), 0) AS revenue,
        COALESCE(SUM(f.cogs), 0) AS cogs,
        COALESCE(SUM(e.commission), 0) AS commission,
        COALESCE(SUM(e.logistics), 0) AS logistics,
        COALESCE(SUM(e.advertising), 0) AS advertising,
        COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS totalExpenses,
        COALESCE(SUM(s.quantity * s.unit_price), 0)
          - COALESCE(SUM(f.cogs), 0)
          - COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS profit
      FROM sales s
      JOIN marketplaces m ON m.id = s.marketplace_id
      LEFT JOIN sale_expenses e ON e.sale_id = s.id
      LEFT JOIN (
        SELECT sale_id, SUM(cogs) AS cogs FROM fifo_allocations GROUP BY sale_id
      ) f ON f.sale_id = s.id
      WHERE (? IS NULL OR s.sale_date >= ?)
        AND (? IS NULL OR s.sale_date <= ?)
        AND (? IS NULL OR m.code = ?)
    `;
    const from = filter.from ?? null;
    const to = filter.to ?? null;
    const mp = filter.marketplace ?? null;
    const row = this.db.prepare(sql).get(from, from, to, to, mp, mp) as {
      soldQty: number;
      revenue: number;
      cogs: number;
      commission: number;
      logistics: number;
      advertising: number;
      totalExpenses: number;
      profit: number;
    };

    const inventory = this.getInventory();
    const margin =
      row.revenue > 0 ? (row.profit / row.revenue) * 100 : 0;

    return {
      ...row,
      marginPct: Math.round(margin * 100) / 100,
      inventoryValue: inventory.totalValue,
      inventoryQty: inventory.totalQty,
    };
  }

  getByProduct(filter: PeriodFilter = {}) {
    const sql = `
      SELECT
        p.id AS productId,
        p.name AS product,
        COALESCE(SUM(s.quantity), 0) AS quantity,
        COALESCE(SUM(s.quantity * s.unit_price), 0) AS revenue,
        COALESCE(SUM(f.cogs), 0) AS cogs,
        COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS expenses,
        COALESCE(SUM(s.quantity * s.unit_price), 0)
          - COALESCE(SUM(f.cogs), 0)
          - COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS profit
      FROM sales s
      JOIN products p ON p.id = s.product_id
      JOIN marketplaces m ON m.id = s.marketplace_id
      LEFT JOIN sale_expenses e ON e.sale_id = s.id
      LEFT JOIN (
        SELECT sale_id, SUM(cogs) AS cogs FROM fifo_allocations GROUP BY sale_id
      ) f ON f.sale_id = s.id
      WHERE (? IS NULL OR s.sale_date >= ?)
        AND (? IS NULL OR s.sale_date <= ?)
        AND (? IS NULL OR m.code = ?)
      GROUP BY p.id, p.name
      ORDER BY profit DESC
    `;
    const from = filter.from ?? null;
    const to = filter.to ?? null;
    const mp = filter.marketplace ?? null;
    const rows = this.db.prepare(sql).all(from, from, to, to, mp, mp) as Array<{
      productId: number;
      product: string;
      quantity: number;
      revenue: number;
      cogs: number;
      expenses: number;
      profit: number;
    }>;
    return rows.map((r) => ({
      ...r,
      marginPct: r.revenue > 0 ? Math.round((r.profit / r.revenue) * 10000) / 100 : 0,
    }));
  }

  getByMarketplace(filter: PeriodFilter = {}) {
    const sql = `
      SELECT
        m.id AS marketplaceId,
        m.name AS marketplace,
        m.code AS marketplaceCode,
        COALESCE(SUM(s.quantity), 0) AS quantity,
        COALESCE(SUM(s.quantity * s.unit_price), 0) AS revenue,
        COALESCE(SUM(f.cogs), 0) AS cogs,
        COALESCE(SUM(e.commission), 0) AS commission,
        COALESCE(SUM(e.logistics), 0) AS logistics,
        COALESCE(SUM(e.advertising), 0) AS advertising,
        COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS expenses,
        COALESCE(SUM(s.quantity * s.unit_price), 0)
          - COALESCE(SUM(f.cogs), 0)
          - COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS profit
      FROM sales s
      JOIN marketplaces m ON m.id = s.marketplace_id
      LEFT JOIN sale_expenses e ON e.sale_id = s.id
      LEFT JOIN (
        SELECT sale_id, SUM(cogs) AS cogs FROM fifo_allocations GROUP BY sale_id
      ) f ON f.sale_id = s.id
      WHERE (? IS NULL OR s.sale_date >= ?)
        AND (? IS NULL OR s.sale_date <= ?)
        AND (? IS NULL OR m.code = ?)
      GROUP BY m.id, m.name, m.code
      ORDER BY profit DESC
    `;
    const from = filter.from ?? null;
    const to = filter.to ?? null;
    const mp = filter.marketplace ?? null;
    const rows = this.db.prepare(sql).all(from, from, to, to, mp, mp) as Array<{
      marketplaceId: number;
      marketplace: string;
      marketplaceCode: string;
      quantity: number;
      revenue: number;
      cogs: number;
      commission: number;
      logistics: number;
      advertising: number;
      expenses: number;
      profit: number;
    }>;
    return rows.map((r) => ({
      ...r,
      marginPct: r.revenue > 0 ? Math.round((r.profit / r.revenue) * 10000) / 100 : 0,
    }));
  }

  getSaleDetail(saleId: number) {
    const sale = this.db
      .prepare(
        `SELECT s.id, s.sale_date AS date, m.name AS marketplace, p.name AS product,
                s.quantity, s.unit_price AS unitPrice,
                (s.quantity * s.unit_price) AS revenue,
                COALESCE(e.commission, 0) AS commission,
                COALESCE(e.logistics, 0) AS logistics,
                COALESCE(e.advertising, 0) AS advertising
         FROM sales s
         JOIN products p ON p.id = s.product_id
         JOIN marketplaces m ON m.id = s.marketplace_id
         LEFT JOIN sale_expenses e ON e.sale_id = s.id
         WHERE s.id = ?`,
      )
      .get(saleId);

    if (!sale) throw new BadRequestException('Sale not found');

    const allocations = this.db
      .prepare(
        `SELECT fa.receipt_id AS receiptId, r.receipt_date AS receiptDate,
                fa.quantity, fa.unit_cost AS unitCost, fa.cogs
         FROM fifo_allocations fa
         JOIN receipts r ON r.id = fa.receipt_id
         WHERE fa.sale_id = ?
         ORDER BY r.receipt_date, r.id`,
      )
      .all(saleId);

    const cogs = (allocations as Array<{ cogs: number }>).reduce(
      (s, a) => s + a.cogs,
      0,
    );
    const s = sale as {
      revenue: number;
      commission: number;
      logistics: number;
      advertising: number;
    };
    const expenses = s.commission + s.logistics + s.advertising;
    const profit = s.revenue - cogs - expenses;

    const ledger = this.db
      .prepare(
        `SELECT operation_type AS type, amount, operation_date AS date
         FROM financial_operations
         WHERE ref_type = 'sale' AND ref_id = ?
         ORDER BY id`,
      )
      .all(saleId);

    return { sale, allocations, cogs, expenses, profit, ledger };
  }

  getProducts() {
    return this.db.prepare('SELECT id, sku, name FROM products ORDER BY name').all();
  }

  getMarketplaces() {
    return this.db.prepare('SELECT id, code, name FROM marketplaces').all();
  }

  createProduct(dto: { name: string; sku?: string }) {
    const name = (dto.name || '').trim();
    if (!name) {
      throw new BadRequestException('name is required');
    }
    const sku =
      (dto.sku || '').trim() ||
      `SKU-${name
        .toUpperCase()
        .replace(/[^A-Z0-9А-ЯЁ]+/gi, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24)}-${Date.now().toString(36).slice(-4)}`;

    try {
      const result = this.db
        .prepare('INSERT INTO products (sku, name) VALUES (?, ?)')
        .run(sku, name);
      return {
        id: Number(result.lastInsertRowid),
        sku,
        name,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('UNIQUE')) {
        throw new BadRequestException('Товар с таким SKU уже существует');
      }
      throw e;
    }
  }

  createReceipt(dto: {
    productId: number;
    date: string;
    quantity: number;
    unitCost: number;
  }) {
    if (!dto.quantity || dto.quantity <= 0) {
      throw new BadRequestException('quantity must be > 0');
    }
    if (dto.unitCost == null || dto.unitCost < 0) {
      throw new BadRequestException('unitCost must be >= 0');
    }
    const result = this.db
      .prepare(
        `INSERT INTO receipts (product_id, receipt_date, quantity, unit_cost, qty_remaining, source)
         VALUES (?, ?, ?, ?, ?, 'manual')`,
      )
      .run(dto.productId, dto.date, dto.quantity, dto.unitCost, dto.quantity);

    this.recalculateFifo();
    return { id: Number(result.lastInsertRowid) };
  }

  createSale(dto: {
    productId: number;
    marketplaceId: number;
    date: string;
    quantity: number;
    unitPrice: number;
    commission?: number;
    logistics?: number;
    advertising?: number;
  }) {
    if (!dto.quantity || dto.quantity <= 0) {
      throw new BadRequestException('quantity must be > 0');
    }

    const stock = this.db
      .prepare(
        `SELECT COALESCE(SUM(qty_remaining), 0) AS qty
         FROM receipts WHERE product_id = ?`,
      )
      .get(dto.productId) as { qty: number };
    if (stock.qty < dto.quantity) {
      throw new BadRequestException(
        `Недостаточно остатка: доступно ${stock.qty}, запрошено ${dto.quantity}`,
      );
    }

    const tx = this.db.transaction(() => {
      const sale = this.db
        .prepare(
          `INSERT INTO sales (product_id, marketplace_id, sale_date, quantity, unit_price, source)
           VALUES (?, ?, ?, ?, ?, 'manual')`,
        )
        .run(
          dto.productId,
          dto.marketplaceId,
          dto.date,
          dto.quantity,
          dto.unitPrice,
        );
      const saleId = Number(sale.lastInsertRowid);
      this.db
        .prepare(
          `INSERT INTO sale_expenses (sale_id, commission, logistics, advertising)
           VALUES (?, ?, ?, ?)`,
        )
        .run(
          saleId,
          dto.commission ?? 0,
          dto.logistics ?? 0,
          dto.advertising ?? 0,
        );
      return saleId;
    });

    const id = tx();
    const fifo = this.recalculateFifo();
    return { id, fifo };
  }

  /** Demo marketplace sync with idempotency via payload hash */
  syncMarketplaceDemo() {
    const payload = {
      marketplace: 'ozon',
      external_id: 'S-OZON-A-1',
      product_external: 'OZON-A-001',
      date: '2024-12-05',
      quantity: 2,
      unit_price: 1500,
    };
    const hash = Buffer.from(JSON.stringify(payload)).toString('base64');
    const mp = this.db
      .prepare(`SELECT id FROM marketplaces WHERE code = 'ozon'`)
      .get() as { id: number };

    const insert = this.db.prepare(
      `INSERT OR IGNORE INTO marketplace_sync_events
         (marketplace_id, event_type, external_id, payload_hash, payload_json, status, occurred_at)
       VALUES (?, 'sale', ?, ?, ?, 'applied', ?)`,
    );
    const info = insert.run(
      mp.id,
      payload.external_id,
      hash,
      JSON.stringify(payload),
      payload.date,
    );

    return {
      inserted: info.changes > 0,
      message:
        info.changes > 0
          ? 'Новое событие синхронизации записано'
          : 'Дубликат проигнорирован (idempotent)',
      payload,
    };
  }
}
