# Сдача тестового EXPIM

## Комплект для Данила

1. **Архив исходников** — `expim-analytics-prototype.zip` (без `node_modules`, `.next`, `dist`, `data`)
2. **Инструкция запуска** — корневой `README.md`
3. **Архитектура и БД** — `docs/ARCHITECTURE.md`
4. **Задание №3** — `docs/TASK3.md`
5. **SQL отчёта** — `docs/REPORT_SQL.sql`
6. **Деплой на VPS** — `docs/DEPLOY.md` (по желанию)

## Сообщение в чат (черновик)

```
Добрый день!

Готово тестовое задание EXPIM — прототип управленческой аналитики (FIFO, Ozon/WB).

▶ Работающий прототип
http://153.51.166.116/login

Вход:
email: expim-admin@mail.com
пароль: Exp1m#Adm9$K7vN2!xQ

Эталон на seed: прибыль 1610 ₽, остатки 2800 ₽, COGS 1800/1000/1200.

▶ Исходники
В архиве + локальный запуск:
1) Распаковать
2) cd backend && npm install && npm run start:dev
3) cd frontend && npm install && npm run dev
4) http://localhost:3001

Тесты: cd backend && npm test (4/4).

▶ Документы
- docs/ARCHITECTURE.md — задание 1
- docs/TASK3.md — задание 3
- docs/REPORT_SQL.sql — SQL отчётности
- docs/DEPLOY.md — деплой (PM2, Nginx, бэкапы)

▶ Стек
NestJS + SQLite + Next.js + shadcn/ui
```

## Перед упаковкой

```bash
cd backend && npm run reset:db   # и перезапуск API
# убедиться: GET /api/summary → profit 1610, inventoryValue 2800
```
