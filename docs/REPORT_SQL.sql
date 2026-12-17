-- Ключевой SQL отчёта управленческой аналитики EXPIM
-- Выручка − COGS(FIFO) − расходы площадки = прибыль
-- Параметры: :from, :to (NULL = без ограничения)

SELECT
  COALESCE(SUM(s.quantity * s.unit_price), 0) AS revenue,
  COALESCE(SUM(f.cogs), 0) AS cogs,
  COALESCE(SUM(e.commission), 0) AS commission,
  COALESCE(SUM(e.logistics), 0) AS logistics,
  COALESCE(SUM(e.advertising), 0) AS advertising,
  COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS total_expenses,
  COALESCE(SUM(s.quantity * s.unit_price), 0)
    - COALESCE(SUM(f.cogs), 0)
    - COALESCE(SUM(e.commission + e.logistics + e.advertising), 0) AS profit
FROM sales s
LEFT JOIN sale_expenses e ON e.sale_id = s.id
LEFT JOIN (
  SELECT sale_id, SUM(cogs) AS cogs
  FROM fifo_allocations
  GROUP BY sale_id
) f ON f.sale_id = s.id
WHERE (:from IS NULL OR s.sale_date >= :from)
  AND (:to IS NULL OR s.sale_date <= :to);

-- Детализация COGS продажи по партиям FIFO:
-- SELECT r.receipt_date, fa.quantity, fa.unit_cost, fa.cogs
-- FROM fifo_allocations fa
-- JOIN receipts r ON r.id = fa.receipt_id
-- WHERE fa.sale_id = :sale_id
-- ORDER BY r.receipt_date, r.id;
