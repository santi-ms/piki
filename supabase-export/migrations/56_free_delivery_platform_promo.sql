-- Promo de "envío gratis" a cargo de Piki (puntual, se activa/desactiva
-- seteando 'free_delivery_until_date' en platform_settings). El cliente no
-- paga el envío, pero el rider tiene que seguir cobrando lo mismo de
-- siempre — como normalmente el cliente le paga el envío directo al rider
-- en efectivo/transferencia (Piki nunca lo cobra vía Mercado Pago), acá
-- separamos "lo que se le cobra al cliente" (delivery_fee, puede bajar a 0)
-- de "lo que gana el rider" (rider_payout_delivery_fee, siempre el cálculo
-- real por distancia) para que Piki sepa cuánto le tiene que transferir a
-- cada rider por su cuenta.
--
-- De paso corrige el mismo problema para los cupones de tipo
-- 'free_delivery' (nunca usado todavía, pero create_order ya tenía la
-- lógica y ponía delivery_fee en 0 sin compensar al rider en ningún lado).

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS rider_payout_delivery_fee numeric;

-- Backfill: para pedidos históricos, delivery_fee siempre fue lo que ganó
-- el rider (no existía ningún mecanismo de envío gratis en producción).
UPDATE public.orders
  SET rider_payout_delivery_fee = delivery_fee
  WHERE rider_payout_delivery_fee IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN rider_payout_delivery_fee SET DEFAULT 0,
  ALTER COLUMN rider_payout_delivery_fee SET NOT NULL;

CREATE OR REPLACE FUNCTION public.is_free_delivery_promo_active()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (
      SELECT (value #>> '{}')::date >=
        (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
      FROM platform_settings WHERE key = 'free_delivery_until_date'
    ),
    false
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_free_delivery_promo_active() TO anon, authenticated;

-- quote_delivery: agrega el flag 'free_delivery' para que el checkout
-- muestre "Envío gratis" en vez del monto, y devuelve delivery_fee en 0
-- cuando la promo está activa (preview — create_order es quien manda de
-- verdad al crear el pedido).
CREATE OR REPLACE FUNCTION public.quote_delivery(
  p_business_id uuid,
  p_address_id uuid DEFAULT NULL,
  p_lat double precision DEFAULT NULL,
  p_lng double precision DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_loc geography;
  v_distance_km numeric;
  v_fee numeric;
  v_promo boolean;
BEGIN
  IF p_address_id IS NOT NULL THEN
    SELECT location INTO v_loc
      FROM addresses
      WHERE id = p_address_id AND (v_user IS NULL OR user_id = v_user);
    IF v_loc IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Dirección no válida.');
    END IF;
  ELSIF p_lat IS NOT NULL AND p_lng IS NOT NULL THEN
    v_loc := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'Falta dirección.');
  END IF;

  BEGIN
    v_distance_km := validate_delivery_distance(p_business_id, v_loc);
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
  END;

  v_fee := calc_delivery_fee(v_distance_km);
  v_promo := public.is_free_delivery_promo_active();

  RETURN jsonb_build_object(
    'ok', true,
    'distance_km', v_distance_km,
    'delivery_fee', CASE WHEN v_promo THEN 0 ELSE v_fee END,
    'free_delivery', v_promo
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.quote_delivery(uuid, uuid, double precision, double precision) TO anon, authenticated;

-- create_order: mismo cuerpo que la migración 54, con el agregado de
-- rider_payout_delivery_fee (siempre el cálculo real) y la promo
-- plataforma-wide (además del free_delivery ya existente por cupón).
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
  v_subtotal numeric := 0;
  v_distance_km numeric;
  v_delivery_fee numeric;
  v_rider_payout_delivery_fee numeric;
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
  v_riders_online integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Tenés que iniciar sesión.' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_business FROM businesses WHERE id = p_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Comercio no encontrado.'; END IF;
  IF v_business.status <> 'active' THEN
    RAISE EXCEPTION 'El comercio no está activo.';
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

    SELECT count(*) INTO v_riders_online
    FROM riders r
    WHERE r.status = 'active'
      AND r.availability = 'online'
      AND (v_business.city_id IS NULL OR r.city_id = v_business.city_id OR r.city_id IS NULL);
    IF v_riders_online = 0 THEN
      RAISE EXCEPTION 'No hay repartidores disponibles en este momento. Probá de nuevo en unos minutos.';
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
    v_subtotal := v_subtotal + v_product.price * v_qty;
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

  -- Promo plataforma-wide (activada/desactivada seteando
  -- free_delivery_until_date en platform_settings): el cliente no paga
  -- envío, pero el rider igual cobra el monto real — rider_payout_delivery_fee
  -- ya quedó fijado arriba antes de tocar v_delivery_fee.
  IF public.is_free_delivery_promo_active() THEN
    v_delivery_fee := 0;
  END IF;

  v_total := GREATEST(0, v_subtotal + v_delivery_fee - v_discount);

  v_effective_rate := effective_commission_rate(v_business);
  v_commission := ROUND(v_subtotal * v_effective_rate / 100.0, 2);
  v_payout := v_subtotal - v_commission;

  INSERT INTO orders (
    customer_id, business_id, delivery_address_id, delivery_address_snapshot,
    subtotal, delivery_fee, rider_payout_delivery_fee, total, commission_amount, business_payout,
    distance_km, status, payment_method, payment_status,
    customer_notes, cash_change_for,
    is_scheduled, scheduled_for,
    discount, coupon_id
  ) VALUES (
    v_user, p_business_id, v_address_id, v_address_snapshot,
    v_subtotal, v_delivery_fee, v_rider_payout_delivery_fee, v_total, v_commission, v_payout,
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
    v_line_subtotal := v_product.price * v_qty;
    INSERT INTO order_items (
      order_id, product_id, product_name, product_image_url,
      quantity, unit_price, subtotal, notes
    ) VALUES (
      v_order_id, v_product.id, v_product.name, v_product.image_url,
      v_qty, v_product.price, v_line_subtotal, v_item->>'notes'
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
