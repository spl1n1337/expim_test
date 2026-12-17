/**
 * PM2 process file for near-zero-downtime reloads on a single VPS.
 *
 * Nest stays at 1 instance (SQLite writer safety).
 * Next can reload with brief connection drain via `pm2 reload`.
 *
 * Usage:
 *   pm2 start deploy/ecosystem.config.cjs --env production
 *   pm2 reload deploy/ecosystem.config.cjs --env production
 */
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const DATA_DIR = process.env.EXPIM_DATA_DIR || path.join(ROOT, 'backend', 'data')

module.exports = {
  apps: [
    {
      name: 'expim-api',
      cwd: path.join(ROOT, 'backend'),
      script: 'dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '400M',
      kill_timeout: 8_000,
      listen_timeout: 10_000,
      wait_ready: false,
      env_production: {
        NODE_ENV: 'production',
        PORT: process.env.API_PORT || 3000,
        EXPIM_AUTH_SECRET: process.env.EXPIM_AUTH_SECRET || 'change-me-in-production',
        EXPIM_DATA_DIR: DATA_DIR,
        EXPIM_CORS_ORIGIN: process.env.EXPIM_CORS_ORIGIN || '',
      },
      error_file: path.join(ROOT, 'deploy', 'logs', 'api-error.log'),
      out_file: path.join(ROOT, 'deploy', 'logs', 'api-out.log'),
      merge_logs: true,
      time: true,
    },
    {
      name: 'expim-web',
      cwd: path.join(ROOT, 'frontend'),
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3001',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '512M',
      kill_timeout: 8_000,
      listen_timeout: 15_000,
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
        API_ORIGIN: process.env.API_ORIGIN || 'http://127.0.0.1:3000',
      },
      error_file: path.join(ROOT, 'deploy', 'logs', 'web-error.log'),
      out_file: path.join(ROOT, 'deploy', 'logs', 'web-out.log'),
      merge_logs: true,
      time: true,
    },
  ],
}
