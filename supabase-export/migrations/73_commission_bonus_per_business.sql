-- Comisión bonificada POR COMERCIO.
--
-- Antes la tarifa bonificada (durante los primeros 3 meses) estaba hardcodeada
-- en 8% dentro de effective_commission_rate, igual para todos. Ahora se guarda
-- por comercio en businesses.commission_rate_bonus para poder cambiar la tarifa
-- de los NUEVOS comercios sin tocar a los que ya venían con su bonificación.
--
-- Cambio de negocio: los comercios NUEVOS (de ahora en más) arrancan con
-- bonificada del 10%; los que ya existían conservan su 8% hasta que se les
-- venza. La estándar sigue siendo 15% (commission_rate) y la duración sigue
-- siendo 3 meses desde la activación.

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS commission_rate_bonus numeric(5,2);

-- Todos los comercios YA existentes conservan su bonificada actual (8%).
UPDATE public.businesses
  SET commission_rate_bonus = 8.00
  WHERE commission_rate_bonus IS NULL;

-- Los comercios nuevos (de ahora en más) arrancan con bonificada del 10%.
ALTER TABLE public.businesses
  ALTER COLUMN commission_rate_bonus SET DEFAULT 10.00;
ALTER TABLE public.businesses
  ALTER COLUMN commission_rate_bonus SET NOT NULL;

-- Sanity 0–100 (igual que commission_rate).
ALTER TABLE public.businesses
  DROP CONSTRAINT IF EXISTS businesses_commission_rate_bonus_check;
ALTER TABLE public.businesses
  ADD CONSTRAINT businesses_commission_rate_bonus_check
  CHECK (commission_rate_bonus >= 0 AND commission_rate_bonus <= 100);

COMMENT ON COLUMN public.businesses.commission_rate_bonus IS
  'Tarifa de comisión bonificada (%) que paga el comercio mientras commission_rate_bonus_until > now(). Nuevos comercios: 10%. Comercios previos a este cambio: 8%.';

COMMENT ON COLUMN public.businesses.commission_rate_bonus_until IS
  'Hasta esta fecha el comercio paga commission_rate_bonus (bonificada). Después paga commission_rate (default 15%). Se setea al aprobar el comercio por primera vez (+3 meses). Admin puede extenderla manualmente.';

-- effective_commission_rate ahora usa la bonificada guardada por comercio
-- (en vez del 8% fijo). El COALESCE a 8.00 es solo una red de seguridad por si
-- alguna fila vieja quedara sin valor; con la columna NOT NULL no debería pasar.
CREATE OR REPLACE FUNCTION public.effective_commission_rate(p_business businesses)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN p_business.commission_rate_bonus_until IS NOT NULL
         AND p_business.commission_rate_bonus_until > now()
      THEN COALESCE(p_business.commission_rate_bonus, 8.00)
    ELSE p_business.commission_rate
  END;
$$;
