# EXPIM — деплой на VPS (почти zero-downtime)

## Что сделано

| Компонент | Файл | Назначение |
|---|---|---|
| PM2 | `deploy/ecosystem.config.cjs` | API + UI, `reload` без полного stop |
| Nginx | `deploy/nginx/expim.conf` | HTTPS-ready proxy, `/api` → Nest, `/` → Next |
| Релиз | `deploy/scripts/deploy.sh` | backup → build → `pm2 reload` → healthcheck |
| Бэкап | `deploy/scripts/backup-db.sh` | SQLite `.backup` + gzip + ротация |
| Откат | `deploy/scripts/rollback.sh` | восстановить БД из бэкапа |
| Health | `deploy/scripts/healthcheck.sh` | API `/api/health` + UI `/login` |

### Про zero-downtime честно

- **`pm2 reload`** — near-ZD: старый процесс дорабатывает запросы, новый поднимается рядом.
- **Nest = 1 инстанс** — из‑за SQLite (один writer). Короткий разрыв возможен на момент reload API (обычно &lt;1–2 с).
- **Строгий multi-instance ZD** — после перехода на Postgres.

## Первый запуск на сервере

```bash
# 1) Node 20+, nginx, sqlite3, pm2
sudo apt update
sudo apt install -y nginx sqlite3
sudo npm i -g pm2

# 2) Код
git clone <repo> /opt/expim && cd /opt/expim

# 3) Секреты
cp deploy/.env.example .env.production
nano .env.production   # обязательно EXPIM_AUTH_SECRET

# 4) Деплой
chmod +x deploy/scripts/*.sh
./deploy/scripts/deploy.sh

# 5) Nginx
sudo cp deploy/nginx/expim.conf /etc/nginx/sites-available/expim
sudo ln -sf /etc/nginx/sites-available/expim /etc/nginx/sites-enabled/expim
sudo nginx -t && sudo systemctl reload nginx
# HTTPS: sudo certbot --nginx -d your.domain

# 6) Автозапуск PM2
pm2 startup
pm2 save
```

## Обновление

```bash
cd /opt/expim
git pull
./deploy/scripts/deploy.sh
```

Перед каждым релизом автоматически делается бэкап БД.

## Бэкапы по cron

```bash
crontab -e
# каждый день в 03:15 UTC
15 3 * * * EXPIM_DATA_DIR=/var/lib/expim EXPIM_BACKUP_DIR=/var/backups/expim /opt/expim/deploy/scripts/backup-db.sh >> /var/log/expim-backup.log 2>&1
```

## Ошибки и мониторинг

1. **Логи процессов:** `pm2 logs` / `deploy/logs/*.log`
2. **Health:** `curl -fsS https://your.domain/healthz` (или `/api/health`)
3. **Внешний монитор:** Uptime Kuma / Better Stack → алерт, если health ≠ 200
4. **Приложение:** Nest отдаёт JSON 4xx/5xx; UI показывает ошибку в шапке и редиректит на `/login` при 401
5. **Автоподъём:** `pm2` + `max_memory_restart`, `pm2 startup` после ребута VPS
6. **Откат данных:** `./deploy/scripts/rollback.sh` (или путь к конкретному `.sqlite.gz`)

## Переменные

См. `deploy/.env.example`. Критично в проде:

- `EXPIM_AUTH_SECRET` — секрет JWT
- `EXPIM_DATA_DIR` — каталог SQLite вне репозитория (например `/var/lib/expim`)
- `EXPIM_CORS_ORIGIN` — домен UI, если API открыт отдельно

## Доступ

После деплоя логин тот же, что в корневом `README.md` (`expim-admin@mail.com`).
