-- Confirmado empíricamente (simulando auth.role()='service_role' en una
-- transacción de prueba): admin_upsert_coupon, admin_delete_coupon,
-- admin_extend_business_bonus, admin_register_rider_deposit y
-- admin_get_user_email chequean `IF NOT is_admin() THEN RAISE EXCEPTION`
-- sin ningún bypass — pero is_admin() lee auth.uid(), que es NULL bajo el
-- service-role key (su JWT no lleva claim `sub`). Como el panel de
-- superadmin llama a las cinco via getAdminClient() (service-role), estas
-- funciones vienen tirando 'No autorizado' / 'Solo administradores...' en
-- CADA llamada real desde que se escribieron así — gestión de cupones,
-- extensión de bonificación, registro de depósitos de rider y búsqueda de
-- email de usuario estaban rotos en producción.
--
-- Se corrige con el mismo patrón ya usado en admin_set_business_status /
-- admin_set_rider_status / admin_create_business_for_user: dejar pasar al
-- service-role explícitamente via auth.role(), no via auth.uid() IS NULL
-- (que también sería cierto para una llamada anónima real).

CREATE OR REPLACE FUNCTION public.admin_delete_coupon(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uses int;
BEGIN
  IF auth.role() <> 'service_role' AND NOT is_admin() THEN
    RAISE EXCEPTION 'Solo administradores pueden gestionar cupones.';
  END IF;
  SELECT count(*) INTO v_uses FROM coupon_usages WHERE coupon_id = p_id;
  IF v_uses > 0 THEN
    UPDATE coupons SET is_active = false WHERE id = p_id;
  ELSE
    DELETE FROM coupons WHERE id = p_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_extend_business_bonus(p_business_id uuid, p_new_until timestamp with time zone)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row businesses;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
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

CREATE OR REPLACE FUNCTION public.admin_get_user_email(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_email text;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;
  SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
  RETURN v_email;
END
$$;

CREATE OR REPLACE FUNCTION public.admin_register_rider_deposit(p_rider_id uuid, p_amount numeric, p_paid_at timestamp with time zone DEFAULT now(), p_reference text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
RETURNS rider_deposits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row rider_deposits;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'El monto debe ser positivo.';
  END IF;

  INSERT INTO public.rider_deposits (rider_id, amount, paid_at, reference, notes, recorded_by)
  VALUES (p_rider_id, p_amount, COALESCE(p_paid_at, now()),
          NULLIF(trim(p_reference),''), NULLIF(trim(p_notes),''), auth.uid())
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.admin_upsert_coupon(p_code text, p_description text, p_type coupon_type, p_value numeric, p_id uuid DEFAULT NULL::uuid, p_min_order_amount numeric DEFAULT NULL::numeric, p_max_discount numeric DEFAULT NULL::numeric, p_max_uses integer DEFAULT NULL::integer, p_max_uses_per_user integer DEFAULT 1, p_valid_from timestamp with time zone DEFAULT now(), p_valid_until timestamp with time zone DEFAULT NULL::timestamp with time zone, p_is_active boolean DEFAULT true)
RETURNS coupons
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row coupons%ROWTYPE;
BEGIN
  IF auth.role() <> 'service_role' AND NOT is_admin() THEN
    RAISE EXCEPTION 'Solo administradores pueden gestionar cupones.';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO coupons (
      code, description, type, value, min_order_amount, max_discount,
      max_uses, max_uses_per_user, valid_from, valid_until, is_active
    ) VALUES (
      upper(p_code), p_description, p_type, p_value, p_min_order_amount, p_max_discount,
      p_max_uses, p_max_uses_per_user, p_valid_from, p_valid_until, p_is_active
    )
    RETURNING * INTO v_row;
  ELSE
    UPDATE coupons SET
      code = upper(p_code),
      description = p_description,
      type = p_type,
      value = p_value,
      min_order_amount = p_min_order_amount,
      max_discount = p_max_discount,
      max_uses = p_max_uses,
      max_uses_per_user = p_max_uses_per_user,
      valid_from = p_valid_from,
      valid_until = p_valid_until,
      is_active = p_is_active
    WHERE id = p_id
    RETURNING * INTO v_row;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Cupón no encontrado.';
    END IF;
  END IF;

  RETURN v_row;
END;
$$;
