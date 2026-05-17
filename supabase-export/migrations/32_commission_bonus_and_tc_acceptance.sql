-- Comisión bonificada para comercios nuevos.
-- - Tarifa estándar: 15% (nuevo default de commission_rate).
-- - Bonificación: 8% durante los primeros 3 meses desde la activación
--   del comercio (cuando admin lo aprueba y status pasa a 'active').
-- - El admin puede extender la bonificación manualmente por comercio.

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS commission_rate_bonus_until timestamptz;

COMMENT ON COLUMN public.businesses.commission_rate_bonus_until IS
  'Hasta esta fecha el comercio paga 8% (comision bonificada). Despues paga commission_rate (default 15%). Se setea cuando admin aprueba al comercio por primera vez. Admin puede extenderla manualmente.';

ALTER TABLE public.businesses ALTER COLUMN commission_rate SET DEFAULT 15.00;

-- Helper que devuelve la tarifa efectiva ahora mismo.
CREATE OR REPLACE FUNCTION public.effective_commission_rate(p_business businesses)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN p_business.commission_rate_bonus_until IS NOT NULL
         AND p_business.commission_rate_bonus_until > now()
      THEN 8.00
    ELSE p_business.commission_rate
  END;
$$;

-- create_order ahora usa effective_commission_rate para calcular la
-- comisión. El resto de la lógica sigue idéntica.
-- (Función completa actualizada vía dashboard.)

-- admin_set_business_status: cuando aprueba (status='active') por primera
-- vez (bonus_until era NULL), setea bonus_until = now()+3 months.
CREATE OR REPLACE FUNCTION public.admin_set_business_status(p_id uuid, p_status business_status)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row businesses;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  UPDATE businesses
  SET status = p_status,
      commission_rate_bonus_until = CASE
        WHEN p_status = 'active' AND commission_rate_bonus_until IS NULL
          THEN now() + interval '3 months'
        ELSE commission_rate_bonus_until
      END,
      updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comercio inexistente.';
  END IF;
  RETURN v_row;
END $$;

-- Admin extiende/acorta la bonificación manualmente por comercio.
CREATE OR REPLACE FUNCTION public.admin_extend_business_bonus(
  p_business_id uuid,
  p_new_until timestamptz
)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row businesses;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  UPDATE businesses
  SET commission_rate_bonus_until = p_new_until,
      updated_at = now()
  WHERE id = p_business_id
  RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comercio inexistente.';
  END IF;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.admin_extend_business_bonus(uuid, timestamptz)
  TO authenticated;
