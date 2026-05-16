-- Sprint de performance Tier 3.
-- Refactor rider_balances con CTE (O(riders × orders) -> O(riders)) y
-- nueva búsqueda server-side de productos via trigram index.

CREATE OR REPLACE VIEW public.rider_balances
WITH (security_invoker = on) AS
WITH owed AS (
  SELECT rider_id, SUM(commission_amount) AS total
  FROM public.orders
  WHERE status = 'delivered'
    AND payment_method = 'cash'
    AND rider_id IS NOT NULL
  GROUP BY rider_id
),
dep AS (
  SELECT rider_id, SUM(amount) AS total
  FROM public.rider_deposits
  GROUP BY rider_id
)
SELECT
  r.id AS rider_id,
  r.user_id,
  COALESCE(o.total, 0) AS commission_owed,
  COALESCE(d.total, 0) AS deposited,
  COALESCE(o.total, 0) - COALESCE(d.total, 0) AS balance
FROM public.riders r
LEFT JOIN owed o ON o.rider_id = r.id
LEFT JOIN dep  d ON d.rider_id = r.id;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

CREATE INDEX IF NOT EXISTS idx_products_name_trgm
  ON public.products USING gin (name extensions.gin_trgm_ops)
  WHERE is_available;

CREATE OR REPLACE FUNCTION public.search_businesses_by_product(p_query text)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
  SELECT DISTINCT p.business_id
  FROM public.products p
  JOIN public.businesses b ON b.id = p.business_id
  WHERE p.is_available
    AND b.status = 'active'
    AND p.name ILIKE '%' || p_query || '%'
  LIMIT 100;
$$;

GRANT EXECUTE ON FUNCTION public.search_businesses_by_product(text)
  TO anon, authenticated;
