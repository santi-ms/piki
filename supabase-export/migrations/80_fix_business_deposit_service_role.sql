-- admin_register_business_deposit nació con el mismo bug que la migración 42
-- documentó para admin_register_rider_deposit: chequea is_admin(), que lee
-- auth.uid(), que es NULL bajo el service-role key. Como el panel de Piki
-- llama a estas funciones vía getAdminClient() (service-role), la función
-- habría tirado 'No autorizado' en cada llamada real.
--
-- Mismo patrón de arreglo que la 42: dejar pasar al service-role explícitamente
-- vía auth.role(), no vía auth.uid() IS NULL (que también sería cierto para una
-- llamada anónima real).
CREATE OR REPLACE FUNCTION public.admin_register_business_deposit(
  p_business_id uuid,
  p_amount numeric,
  p_paid_at timestamptz DEFAULT now(),
  p_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS business_deposits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row business_deposits;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'El monto debe ser positivo.';
  END IF;

  INSERT INTO public.business_deposits
    (business_id, amount, paid_at, reference, notes, recorded_by)
  VALUES
    (p_business_id, p_amount, COALESCE(p_paid_at, now()),
     NULLIF(trim(p_reference), ''), NULLIF(trim(p_notes), ''), auth.uid())
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;
