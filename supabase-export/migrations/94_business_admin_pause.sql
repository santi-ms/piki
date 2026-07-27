-- A veces un comercio deja de responder mensajes / no está atento a los
-- pedidos, pero sigue con Mercado Pago conectado, con menú cargado y
-- activo — ninguno de los mecanismos de "Próximamente" que ya existen
-- (falta de MP, menú vacío, ciudad sin lanzar) lo cubre. Esto agrega un
-- pausado manual, solo para admin, que lo trata igual que esos casos:
-- aparece como "Próximamente" y no se le pueden hacer pedidos, sin tocar
-- su conexión de Mercado Pago ni su estado (sigue "active", listo para
-- despausar apenas responda).

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS admin_paused boolean NOT NULL DEFAULT false;

-- Solo admin puede tocar esta columna, igual que status / commission_rate.
CREATE OR REPLACE FUNCTION public.guard_businesses_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.commission_rate IS DISTINCT FROM OLD.commission_rate
     OR NEW.commission_rate_bonus_until IS DISTINCT FROM OLD.commission_rate_bonus_until
     OR NEW.admin_paused IS DISTINCT FROM OLD.admin_paused
  THEN
    RAISE EXCEPTION 'No autorizado a modificar el estado o la comisión del comercio directamente.';
  END IF;
  RETURN NEW;
END $$;

-- Respaldo server-side: create_order rechaza el pedido si el comercio está
-- pausado. El resto de la función queda idéntica a la migración 77.

CREATE OR REPLACE FUNCTION public.create_order(
  p_business_id uuid,
  p_items jsonb,
  p_payment_method payment_method,
  p_address_id uuid DEFAULT NULL::uuid,
  p_new_address jsonb DEFAULT NULL::jsonb,
  p_customer_notes text DEFAULT NULL::text,
  p_cash_change_for numeric DEFAULT NULL::numeric,
  p_scheduled_for timestamp with time zone DEFAULT NULL::timestamp with time zone,
  p_coupon_code text DEFAULT NULL::text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_business businesses%ROWTYPE;
  v_address_id uuid := p_address_id;
  v_address_loc geography;
  v_address_snapshot jsonb;
  v_at_center boolean := false;
  v_subtotal numeric := 0;
  v_distance_km numeric;
  v_delivery_fee numeric;
  v_rider_payout_delivery_fee numeric;
  v_cash_service_fee numeric := 0;
  v_total numeric;
  v_effective_rate numeric;
  v_commission numeric;
  v_payout numeric;
  v_order_id uuid;
  v_item jsonb;
  v_product products%ROWTYPE;
  v_qty integer;
  v_line_subtotal numeric;
  v_is_scheduled boolean := p_scheduled_for IS NOT NULL;
  v_coupon_result jsonb;
  v_coupon_id uuid := NULL;
  v_discount numeric := 0;
  v_free_delivery boolean := false;
  v_pre_launch boolean;
  v_opt jsonb;
  v_opt_delta numeric;
  v_commission_model text;
  v_commission_debtor text;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Tenés que iniciar sesión.' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_business FROM businesses WHERE id = p_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Comercio no encontrado.'; END IF;
  IF v_business.status <> 'active' THEN
    RAISE EXCEPTION 'El comercio no está activo.';
  END IF;

  IF v_business.admin_paused THEN
    RAISE EXCEPTION 'Este comercio no está recibiendo pedidos por el momento.';
  END IF;

  IF p_payment_method = 'mercadopago'
     AND v_business.mp_access_token IS NULL
     AND NOT v_business.settles_via_platform THEN
    RAISE EXCEPTION 'Este comercio todavía no puede recibir pedidos.';
  END IF;

  IF NOT public.is_admin() THEN
    IF v_business.city_id IS NOT NULL THEN
      SELECT is_pre_launch INTO v_pre_launch FROM cities WHERE id = v_business.city_id;
    END IF;
    IF v_pre_launch IS NULL THEN
      SELECT (value #>> '{}')::boolean INTO v_pre_launch
      FROM platform_settings WHERE key = 'pre_launch_mode';
    END IF;
    IF COALESCE(v_pre_launch, false) THEN
      RAISE EXCEPTION 'Todavía no lanzamos Piki en tu ciudad.';
    END IF;
  END IF;

  IF NOT v_is_scheduled THEN
    IF NOT v_business.is_open_now THEN
      RAISE EXCEPTION 'El comercio está cerrado.';
    END IF;
  ELSE
    IF NOT v_business.accepts_scheduled THEN
      RAISE EXCEPTION 'Este comercio no acepta pedidos programados.';
    END IF;
    IF p_scheduled_for < now() + interval '30 minutes' THEN
      RAISE EXCEPTION 'Programá el pedido con al menos 30 minutos de anticipación.';
    END IF;
    IF p_scheduled_for > now() + interval '7 days' THEN
      RAISE EXCEPTION 'Solo se pueden programar pedidos dentro de los próximos 7 días.';
    END IF;
  END IF;

  IF v_address_id IS NULL THEN
    IF p_new_address IS NULL THEN
      RAISE EXCEPTION 'Falta la dirección de entrega.';
    END IF;
    INSERT INTO addresses (
      user_id, label, street, number, apartment, neighborhood,
      reference, location, is_default
    ) VALUES (
      v_user,
      COALESCE(p_new_address->>'label', 'Casa'),
      p_new_address->>'street',
      p_new_address->>'number',
      p_new_address->>'apartment',
      p_new_address->>'neighborhood',
      p_new_address->>'reference',
      ST_SetSRID(ST_MakePoint(
        (p_new_address->>'lng')::double precision,
        (p_new_address->>'lat')::double precision
      ), 4326)::geography,
      COALESCE((p_new_address->>'is_default')::boolean, false)
    )
    RETURNING id, location INTO v_address_id, v_address_loc;
  ELSE
    SELECT location INTO v_address_loc FROM addresses
    WHERE id = v_address_id AND user_id = v_user;
    IF NOT FOUND THEN RAISE EXCEPTION 'Dirección no válida.'; END IF;
  END IF;

  v_at_center := ST_DWithin(
    v_address_loc,
    ST_SetSRID(ST_MakePoint(-55.1199, -27.4878), 4326)::geography, 30);
  IF NOT v_at_center AND v_business.city_id IS NOT NULL THEN
    SELECT ST_DWithin(
             v_address_loc,
             ST_SetSRID(ST_MakePoint(c.center_lng, c.center_lat), 4326)::geography, 30)
      INTO v_at_center
      FROM cities c WHERE c.id = v_business.city_id;
  END IF;
  IF v_at_center THEN
    RAISE EXCEPTION 'La dirección de entrega no tiene una ubicación marcada en el mapa. Editala en Mis direcciones (borrala y agregala de nuevo marcando el punto) antes de pedir.';
  END IF;

  v_distance_km := validate_delivery_distance(p_business_id, v_address_loc);

  SELECT to_jsonb(a) - 'location' || jsonb_build_object(
    'lat', geog_lat(a.location), 'lng', geog_lng(a.location)
  )
  INTO v_address_snapshot
  FROM addresses a WHERE id = v_address_id;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El carrito está vacío.';
  END IF;
  IF jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Demasiados items en el carrito.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_product FROM products
    WHERE id = (v_item->>'product_id')::uuid AND business_id = p_business_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no disponible: %', v_item->>'product_id';
    END IF;
    IF NOT v_product.is_available THEN
      RAISE EXCEPTION 'El producto "%" ya no está disponible.', v_product.name;
    END IF;
    v_qty := LEAST(99, GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1)));
    v_opt := compute_order_item_options(v_product.id, p_business_id, v_item->'options');
    v_opt_delta := (v_opt->>'delta')::numeric;
    v_subtotal := v_subtotal + (v_product.price + v_opt_delta) * v_qty;
  END LOOP;

  IF v_business.min_order_amount IS NOT NULL
     AND v_business.min_order_amount > 0
     AND v_subtotal < v_business.min_order_amount THEN
    RAISE EXCEPTION 'El monto mínimo de este comercio es %', v_business.min_order_amount;
  END IF;

  v_delivery_fee := calc_delivery_fee(v_distance_km);
  v_rider_payout_delivery_fee := v_delivery_fee;

  IF p_coupon_code IS NOT NULL AND length(trim(p_coupon_code)) > 0 THEN
    v_coupon_result := validate_coupon(p_coupon_code, v_subtotal);
    IF NOT (v_coupon_result->>'ok')::boolean THEN
      RAISE EXCEPTION '%', v_coupon_result->>'error';
    END IF;
    v_coupon_id := (v_coupon_result->>'coupon_id')::uuid;
    v_discount := COALESCE((v_coupon_result->>'discount')::numeric, 0);
    v_free_delivery := COALESCE((v_coupon_result->>'free_delivery')::boolean, false);
    IF v_free_delivery THEN
      v_delivery_fee := 0;
    END IF;
  END IF;

  IF public.is_free_delivery_promo_active() THEN
    v_delivery_fee := 0;
  END IF;

  IF p_payment_method = 'cash' THEN
    v_cash_service_fee := round(v_subtotal * 0.08);
  END IF;

  v_total := GREATEST(0, v_subtotal + v_delivery_fee + v_cash_service_fee - v_discount);

  v_effective_rate := effective_commission_rate(v_business);
  v_commission := ROUND(v_subtotal * v_effective_rate / 100.0, 2);
  v_payout := v_subtotal - v_commission;

  -- Quién queda debiendo la comisión de este pedido. Se congela acá: si más
  -- adelante se cambia el modelo, los pedidos ya creados conservan su deudor.
  SELECT (value #>> '{}') INTO v_commission_model
  FROM platform_settings WHERE key = 'commission_model';
  v_commission_debtor := CASE
    WHEN COALESCE(v_commission_model, 'business') = 'rider' THEN 'rider'
    ELSE 'business'
  END;

  INSERT INTO orders (
    customer_id, business_id, delivery_address_id, delivery_address_snapshot,
    subtotal, delivery_fee, rider_payout_delivery_fee, cash_service_fee,
    total, commission_amount, business_payout, commission_debtor,
    distance_km, status, payment_method, payment_status,
    customer_notes, cash_change_for,
    is_scheduled, scheduled_for,
    discount, coupon_id
  ) VALUES (
    v_user, p_business_id, v_address_id, v_address_snapshot,
    v_subtotal, v_delivery_fee, v_rider_payout_delivery_fee, v_cash_service_fee,
    v_total, v_commission, v_payout, v_commission_debtor,
    v_distance_km,
    CASE WHEN p_payment_method = 'cash'
         THEN 'pending_business'::order_status
         ELSE 'pending_payment'::order_status
    END,
    p_payment_method,
    'pending'::payment_status,
    p_customer_notes,
    p_cash_change_for,
    v_is_scheduled,
    p_scheduled_for,
    v_discount,
    v_coupon_id
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_product FROM products
    WHERE id = (v_item->>'product_id')::uuid;
    v_qty := LEAST(99, GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1)));
    v_opt := compute_order_item_options(v_product.id, p_business_id, v_item->'options');
    v_opt_delta := (v_opt->>'delta')::numeric;
    v_line_subtotal := (v_product.price + v_opt_delta) * v_qty;
    INSERT INTO order_items (
      order_id, product_id, product_name, product_image_url,
      quantity, unit_price, subtotal, notes, selected_options
    ) VALUES (
      v_order_id, v_product.id, v_product.name, v_product.image_url,
      v_qty, v_product.price + v_opt_delta, v_line_subtotal, v_item->>'notes',
      CASE WHEN jsonb_array_length(v_opt->'snapshot') > 0 THEN v_opt->'snapshot' ELSE NULL END
    );
  END LOOP;

  IF v_coupon_id IS NOT NULL THEN
    INSERT INTO coupon_usages (coupon_id, user_id, order_id, discount_applied)
    VALUES (v_coupon_id, v_user, v_order_id, v_discount);

    UPDATE coupons SET uses_count = uses_count + 1
      WHERE id = v_coupon_id AND (max_uses IS NULL OR uses_count < max_uses);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Este cupón alcanzó el máximo de usos.';
    END IF;
  END IF;

  RETURN v_order_id;
END;
$function$;
