# EXPIM — прототип управленческой аналитики

Внутренний прототип товарного учёта и финансовой аналитики для продаж на Ozon и Wildberries.

**Стек:** NestJS + SQLite + Next.js (App Router) + shadcn/ui

## Быстрый старт

```bash
# Терминал 1 — API (порт 3000)
cd backend
npm install
npm run start:dev

# Терминал 2 — UI (порт 3001)
cd frontend
npm install
npm run dev
```

Открыть: http://localhost:3001

API health: http://localhost:3000/api/health

### Доступ

| | |
|---|---|
| Email | `expim-admin@mail.com` |
| Пароль | `Exp1m#Adm9$K7vN2!xQ` |

После входа открывается аналитика; API защищён Bearer-токеном (кроме `/api/health` и `/api/auth/login`).

## Что реализовано

Интерфейс по разделам:

1. **Обзор** — утренние KPI, состав прибыли, товары, расходы МП, капитал в остатках  
2. **Продажи** — список, FIFO drill-down, добавление продажи  
3. **Поступления** — партии закупок, добавление поступления  
4. **Остатки** — агрегаты и FIFO-слои  

Также:

- Себестоимость продаж по **FIFO**
- Фильтр по периоду
- SQL отчёта: `docs/REPORT_SQL.sql`
- Автотесты FIFO: `backend/src/fifo/fifo.engine.spec.ts`
- Аудит соответствия ТЗ: `docs/COMPLIANCE_AUDIT.md`

## Документация

| Файл | Содержание |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Задание №1: сущности, БД, интеграции, расширяемость |
| [docs/TASK3.md](docs/TASK3.md) | Задание №3: интеграции, perf, CI/CD, ИИ, улучшения |
| [docs/DEPLOY.md](docs/DEPLOY.md) | VPS: PM2 reload, Nginx, бэкапы, healthcheck, rollback |
| [docs/REPORT_SQL.sql](docs/REPORT_SQL.sql) | Пример SQL отчётности |

## Деплой на VPS (почти zero-downtime)

```bash
cp deploy/.env.example .env.production
# задать EXPIM_AUTH_SECRET
chmod +x deploy/scripts/*.sh
./deploy/scripts/deploy.sh
```

Подробности: [docs/DEPLOY.md](docs/DEPLOY.md) — Nginx, cron-бэкапы SQLite, откат, мониторинг `/healthz`.

## Проверка FIFO на тестовых данных

| Продажа | COGS |
|---|---|
| 05.12 Ozon Товар А ×2 | 800 + 1000 = **1800** |
| 06.12 WB Товар А ×1 | **1000** |
| 07.12 Ozon Товар Б ×2 | 2×600 = **1200** |

Остатки: Товар А — 1×1000 ₽; Товар Б — 3×600 ₽; итог запаса **2800 ₽**.

## Тесты

```bash
cd backend
npm test
```

## Сброс демо-данных

После ручных добавлений продаж/поступлений цифры могут отличаться от эталона ТЗ.
Чтобы вернуть seed (прибыль **1610 ₽**, остатки **2800 ₽**):

```bash
cd backend
npm run reset:db
# затем перезапустить API: npm run start:dev
```

## Ограничения прототипа

- Нет реальных кабинетов Ozon/WB (есть mock `POST /api/sync/demo`)
- Возвраты заложены в схеме, UI/API обработки нет (в датасете ТЗ возвратов нет)
- FIFO при изменениях — полный пересчёт (достаточно для демо)
- Остатки всегда «на текущий момент», не «as of» конца периода
- SQLite-файл: `backend/data/expim.sqlite` (создаётся при старте)

## Дальнейший порядок разработки

1. Адаптеры Ozon/WB + идемпотентный sync
2. Возвраты и корректировки FIFO
3. Витрины отчётов + Postgres
4. Закрытие периодов / audit
5. ИИ-агент поверх аналитического API
