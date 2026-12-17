import { Injectable } from '@nestjs/common';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class DatabaseService {
  public db: Database.Database;

  constructor() {
    const dataDir =
      process.env.EXPIM_DATA_DIR || path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(path.join(dataDir, 'expim.sqlite'));
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.migrate();
    this.seedIfEmpty();
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS marketplaces (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS marketplace_listings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id),
        marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
        external_sku TEXT NOT NULL,
        external_product_id TEXT,
        UNIQUE(marketplace_id, external_sku)
      );

      CREATE TABLE IF NOT EXISTS receipts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id),
        receipt_date TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        unit_cost REAL NOT NULL CHECK(unit_cost >= 0),
        qty_remaining INTEGER NOT NULL CHECK(qty_remaining >= 0),
        source TEXT NOT NULL DEFAULT 'manual',
        external_id TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id),
        marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
        sale_date TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        unit_price REAL NOT NULL CHECK(unit_price >= 0),
        external_id TEXT,
        source TEXT NOT NULL DEFAULT 'manual',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(marketplace_id, external_id)
      );

      CREATE TABLE IF NOT EXISTS sale_expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL UNIQUE REFERENCES sales(id) ON DELETE CASCADE,
        commission REAL NOT NULL DEFAULT 0,
        logistics REAL NOT NULL DEFAULT 0,
        advertising REAL NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS returns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER REFERENCES sales(id),
        product_id INTEGER NOT NULL REFERENCES products(id),
        marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
        return_date TEXT NOT NULL,
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        refund_amount REAL NOT NULL DEFAULT 0,
        external_id TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      -- FIFO allocations: which receipt lot covered which sale units
      CREATE TABLE IF NOT EXISTS fifo_allocations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
        receipt_id INTEGER NOT NULL REFERENCES receipts(id),
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        unit_cost REAL NOT NULL,
        cogs REAL NOT NULL
      );

      -- Append-only financial ledger for auditability
      CREATE TABLE IF NOT EXISTS financial_operations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operation_type TEXT NOT NULL,
        ref_type TEXT NOT NULL,
        ref_id INTEGER NOT NULL,
        product_id INTEGER REFERENCES products(id),
        marketplace_id INTEGER REFERENCES marketplaces(id),
        operation_date TEXT NOT NULL,
        amount REAL NOT NULL,
        meta_json TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      -- Marketplace sync: raw events + idempotency
      CREATE TABLE IF NOT EXISTS marketplace_sync_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        marketplace_id INTEGER NOT NULL REFERENCES marketplaces(id),
        event_type TEXT NOT NULL,
        external_id TEXT NOT NULL,
        payload_hash TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        occurred_at TEXT NOT NULL,
        ingested_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(marketplace_id, event_type, external_id, payload_hash)
      );

      CREATE INDEX IF NOT EXISTS idx_receipts_product_date ON receipts(product_id, receipt_date, id);
      CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
      CREATE INDEX IF NOT EXISTS idx_sales_product ON sales(product_id);
      CREATE INDEX IF NOT EXISTS idx_fifo_sale ON fifo_allocations(sale_id);
      CREATE INDEX IF NOT EXISTS idx_finops_date ON financial_operations(operation_date);
    `);
  }

  private seedIfEmpty() {
    const count = this.db.prepare('SELECT COUNT(*) AS c FROM products').get() as {
      c: number;
    };
    if (count.c > 0) return;

    const insertProduct = this.db.prepare(
      'INSERT INTO products (sku, name) VALUES (?, ?)',
    );
    const insertMp = this.db.prepare(
      'INSERT INTO marketplaces (code, name) VALUES (?, ?)',
    );
    const insertListing = this.db.prepare(
      `INSERT INTO marketplace_listings (product_id, marketplace_id, external_sku, external_product_id)
       VALUES (?, ?, ?, ?)`,
    );

    const tx = this.db.transaction(() => {
      insertMp.run('ozon', 'Ozon');
      insertMp.run('wb', 'Wildberries');

      const productA = Number(insertProduct.run('PRODUCT-A', 'Товар А').lastInsertRowid);
      const productB = Number(insertProduct.run('PRODUCT-B', 'Товар Б').lastInsertRowid);

      insertListing.run(productA, 1, 'OZON-A-001', '100001');
      insertListing.run(productA, 2, 'WB-A-001', '200001');
      insertListing.run(productB, 1, 'OZON-B-001', '100002');
      insertListing.run(productB, 2, 'WB-B-001', '200002');

      // Seed receipts (qty_remaining = quantity initially; FIFO engine will adjust)
      const insertReceipt = this.db.prepare(
        `INSERT INTO receipts (product_id, receipt_date, quantity, unit_cost, qty_remaining, source, external_id)
         VALUES (?, ?, ?, ?, ?, 'seed', ?)`,
      );
      insertReceipt.run(productA, '2024-12-01', 1, 800, 1, 'R-1');
      insertReceipt.run(productA, '2024-12-03', 3, 1000, 3, 'R-2');
      insertReceipt.run(productB, '2024-12-04', 5, 600, 5, 'R-3');

      const insertSale = this.db.prepare(
        `INSERT INTO sales (product_id, marketplace_id, sale_date, quantity, unit_price, external_id, source)
         VALUES (?, ?, ?, ?, ?, ?, 'seed')`,
      );
      const insertExpense = this.db.prepare(
        `INSERT INTO sale_expenses (sale_id, commission, logistics, advertising)
         VALUES (?, ?, ?, ?)`,
      );

      const s1 = Number(
        insertSale.run(productA, 1, '2024-12-05', 2, 1500, 'S-OZON-A-1').lastInsertRowid,
      );
      insertExpense.run(s1, 300, 100, 150);

      const s2 = Number(
        insertSale.run(productA, 2, '2024-12-06', 1, 1500, 'S-WB-A-1').lastInsertRowid,
      );
      insertExpense.run(s2, 150, 50, 100);

      const s3 = Number(
        insertSale.run(productB, 1, '2024-12-07', 2, 1200, 'S-OZON-B-1').lastInsertRowid,
      );
      insertExpense.run(s3, 240, 120, 80);
    });

    tx();
  }
}
