# EXPIM — Архитектура прототипа управленческой аналитики

## 1. Обзор системы

Модульный монолит: NestJS API + SQLite (ядро данных и FIFO) + Next.js SPA (shadcn/ui).

```mermaid
flowchart TB
  subgraph UI["Presentation"]
    Next["Next.js + shadcn/ui"]
  end

  subgraph API["Application / NestJS"]
    Analytics["Analytics Module"]
    FIFO["FIFO Engine"]
    Sync["Marketplace Sync Adapter"]
  end

  subgraph Data["Data layer"]
    SQLite[(SQLite)]
    Ledger["financial_operations"]
    Lots["receipts + fifo_allocations"]
  end

  subgraph External["Integrations (future / mock)"]
    Ozon["Ozon Seller API"]
    WB["Wildberries API"]
  end

  Next --> Analytics
  Analytics --> FIFO
  Analytics --> SQLite
  FIFO --> Lots
  Analytics --> Ledger
  Sync --> Ozon
  Sync --> WB
  Sync --> Analytics
```

## 2. Основные сущности и связи

| Сущность | Назначение |
|---|---|
| `products` | Единый товарный справочник компании |
| `marketplaces` | Ozon / Wildberries |
| `marketplace_listings` | Внешние SKU/ID товара на каждой площадке |
| `receipts` | Партии поступлений (цена закупки + `qty_remaining`) |
| `sales` | Продажи с привязкой к площадке |
| `sale_expenses` | Комиссия / логистика / реклама по продаже |
| `returns` | Возвраты (заложено под развитие) |
| `fifo_allocations` | Детализация списания партий на продажу |
| `financial_operations` | Append-only финансовый журнал |
| `marketplace_sync_events` | Идемпотентный журнал сырых событий МП |

```mermaid
erDiagram
  PRODUCTS ||--o{ MARKETPLACE_LISTINGS : listed_as
  MARKETPLACES ||--o{ MARKETPLACE_LISTINGS : has
  PRODUCTS ||--o{ RECEIPTS : purchased
  PRODUCTS ||--o{ SALES : sold
  MARKETPLACES ||--o{ SALES : via
  SALES ||--|| SALE_EXPENSES : has
  SALES ||--o{ FIFO_ALLOCATIONS : consumed_from
  RECEIPTS ||--o{ FIFO_ALLOCATIONS : provides
  SALES ||--o{ FINANCIAL_OPERATIONS : posts
  PRODUCTS ||--o{ RETURNS : returned
```

### Связь поступлений → продаж → финансов

1. Поступление создаёт партию (`receipts`) с полной `qty_remaining`.
2. Продажа фиксируется в `sales` + расходах `sale_expenses`.
3. FIFO-движок распределяет количество продажи по старейшим партиям → `fifo_allocations` (COGS).
4. В `financial_operations` пишутся проводки: `revenue`, `cogs`, `expense_*`.
5. Отчёты строятся из продаж + FIFO + расходов; детализация показателя = drill-down в allocations/ledger.

### Возвраты (заложено в основу)

1. Событие возврата пишется в `returns` (связь с `sale_id` при наличии).
2. Сторно: обратные проводки в `financial_operations` + возврат количества в исходные/новые партии.
3. Backdated возврат → тот же механизм пересчёта FIFO, что и при правках продаж МП.
4. В прототипе UI возвратов не реализован (в тестовых данных задания их нет).

## 3. Структура БД (SQL)

См. миграцию в `backend/src/database/database.service.ts`.

Ключевые принципы:

- **Один товар — много закупок** → отдельные строки `receipts` с разной `unit_cost`.
- **Один товар — две площадки** → `marketplace_listings` + `sales.marketplace_id`.
- **Разные внешние ID** → `external_sku` / `external_product_id` на listing.
- **FIFO** → `fifo_allocations` + пересчёт `qty_remaining`.
- **Backdated updates** → полный/частичный пересчёт FIFO от затронутой даты (в прототипе — полный rebuild).
- **Идемпотентность синка** → UNIQUE `(marketplace_id, event_type, external_id, payload_hash)`.

## 4. Интеграция с API Ozon и Wildberries

```mermaid
sequenceDiagram
  participant Cron as Scheduler
  participant Adapter as MP Adapter
  participant Raw as sync_events
  participant Domain as Domain Services
  participant FIFO as FIFO Engine

  Cron->>Adapter: pull sales/returns/finance (period)
  Adapter->>Raw: upsert by external_id + payload_hash
  alt payload unchanged
    Raw-->>Adapter: ignore duplicate
  else new or changed payload
    Raw->>Domain: apply / update sale + expenses
    Domain->>FIFO: recalculate from affected date
  end
```

Паттерн:

1. **Anti-corruption layer** — отдельные адаптеры Ozon/WB → канонические события.
2. **Staging** — сначала сырые события в `marketplace_sync_events`.
3. **Idempotency** — повторная загрузка той же операции не создаёт дубль.
4. **Reconciliation** — если payload изменился, статус `stale` → переприменение + FIFO rebuild.
5. **Mapping** — внешний SKU → `products` через `marketplace_listings`.

В прототипе: `POST /api/sync/demo` имитирует идемпотентный приём события.

## 5. Расширяемость без переработки основы

- **Единый товарный master** (`products`) — общий для закупок, склада, продаж, ИИ.
- **Событийный финансовый журнал** — новые модули пишут операции, не ломая отчёты.
- **Адаптеры интеграций** — подключение новой площадки = новый adapter, не новая схема продаж.
- **Модульные границы NestJS** — `Purchasing`, `Inventory`, `Sales`, `Finance`, `Analytics`, `Agents`.
- **FIFO как доменный сервис** — переиспользуется возвратами, корректировками, отчётами.

Будущие модули:

| Модуль | Точка расширения |
|---|---|
| Закупки / поставщики | `receipts` + supplier entities |
| Склад / ячейки | inventory locations поверх `qty_remaining` |
| Возвраты | таблица `returns` + reverse FIFO / adjust COGS |
| ИИ-агенты | read-модели аналитики + tools поверх API |
| Автоматизация | outbox / jobs по `financial_operations` |

## 6. Обоснование стека

- **NestJS** — модульность, DI, удобный рост до сервисов/очередей.
- **Next.js + shadcn/ui** — управленческий UI на React.
- **SQLite** — нулевой ops-порог для прототипа; схема переносится на PostgreSQL.
- **Pure FIFO engine** — тестируемая бизнес-логика без привязки к ORM.
