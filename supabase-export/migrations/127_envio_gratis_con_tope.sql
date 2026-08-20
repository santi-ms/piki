-- El envío gratis pasa a tener tope: Piki cubre hasta $3.000, el resto lo
-- paga el cliente.
--
-- Cuando nació la promo, la tarifa era plana y regalar el envío costaba
-- ~$2.200 por pedido. Con la tarifa por tramos (migración 126) un envío de
-- 7,7 km vale $12.200: un solo pedido lejano con promo se comía el margen de
-- seis pedidos normales, y la promo se volvía imposible de prender sin mirar
-- el mapa primero.
--
-- El tope en $3.000 no es casual: es la tarifa base. Piki regala el envío
-- "de ciudad" (hasta el radio incluido) y la distancia extra corre por cuenta
-- de quien vive lejos — que es exactamente el costo que ese pedido agrega.
--
-- Aplica a los dos caminos que regalaban el envío: la promo de plataforma
-- (jueves / fecha manual) y los cupones con free_delivery. El rider no se
-- entera de nada: cobra la tarifa completa (rider_payout_delivery_fee) igual
-- que siempre; lo que cambia es qué parte pone Piki y qué parte el cliente.
--
-- Sin la clave en platform_settings el tope es infinito y todo se comporta
-- como antes: borrarla es el apagador.

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('free_delivery_max_subsidy', '3000',
   'Tope en ARS de lo que Piki cubre por envío en promos de envío gratis (promo de plataforma y cupones). El excedente lo paga el cliente. Sin esta clave, el subsidio es total.')
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value,
      description = EXCLUDED.description;

-- Lo que paga el cliente de un envío bajo promo. En un solo lugar para que
-- create_order (lo que se cobra) y quote_delivery (lo que ve el checkout)
-- no puedan divergir.
CREATE OR REPLACE FUNCTION public.free_delivery_customer_fee(p_fee numeric)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
  SELECT GREATEST(
    COALESCE(p_fee, 0) - COALESCE(
      (SELECT (value #>> '{}')::numeric
         FROM platform_settings
        WHERE key = 'free_delivery_max_subsidy'),
      1e9
    ),
    0
  );
$function$;

-- quote_delivery: devuelve el fee que el cliente paga con la promo aplicada,
-- más los números para que el checkout muestre el descuento sin calcular nada:
--   full_delivery_fee          — la tarifa real, sin promo
--   free_delivery_customer_fee — lo que pagaría el cliente si un beneficio de
--                                envío gratis (promo o cupón) está activo
CREATE OR REPLACE FUNCTION public.quote_delivery(
  p_business_id uuid,
  p_address_id uuid DEFAULT NULL::uuid,
  p_lat double precision DEFAULT NULL::double precision,
  p_lng double precision DEFAULT NULL::double precision,
  p_subtotal numeric DEFAULT NULL::numeric
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $function$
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
  v_promo := public.is_free_delivery_now(p_business_id, p_subtotal);

  RETURN jsonb_build_object(
    'ok', true,
    'distance_km', v_distance_km,
    'delivery_fee', CASE WHEN v_promo THEN public.free_delivery_customer_fee(v_fee) ELSE v_fee END,
    'free_delivery', v_promo,
    'full_delivery_fee', v_fee,
    'free_delivery_customer_fee', public.free_delivery_customer_fee(v_fee)
  );
END;
$function$;

-- create_order: los dos caminos que ponían el envío en 0 pasan por el tope.
-- El cálculo parte SIEMPRE de la tarifa completa (v_rider_payout_delivery_fee)
-- para que cupón + promo juntos no descuenten el tope dos veces. Todo lo demás
-- queda idéntico a la versión anterior.
CREATE OR REPLACE FUNCTION public.create_order(p_business_id uuid, p_items jsonb, p_payment_method payment_method, p_address_id uuid DEFAULT NULL::uuid, p_new_address jsonb DEFAULT NULL::jsonb, p_customer_notes text DEFAULT NULL::text, p_cash_change_for numeric DEFAULT NULL::numeric, p_scheduled_for timestamp with time zone DEFAULT NULL::timestamp with time zone, p_coupon_code text DEFAULT NULL::text)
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

  -- Tope de deuda: el panel del comercio ya anunciaba este bloqueo
  -- ("si el saldo pasa de X dejas de recibir pedidos en efectivo") pero
  -- nadie lo aplicaba. La regla vive en business_cash_blocked() para que
  -- el checkout muestre lo mismo que valida el servidor.
  IF p_payment_method = 'cash' AND public.business_cash_blocked(p_business_id) THEN
    RAISE EXCEPTION 'Este comercio no está tomando pedidos en efectivo por el momento. Podés pagarlo con Mercado Pago.';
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
  END IF;

  -- Cualquier beneficio de envío gratis (cupón o promo de plataforma) aplica
  -- el subsidio UNA sola vez, sobre la tarifa completa. Antes cada camino
  -- ponía el fee en 0 por su cuenta; con tope, encadenarlos descontaría doble.
  IF v_free_delivery OR public.is_free_delivery_now(p_business_id, v_subtotal) THEN
    v_delivery_fee := public.free_delivery_customer_fee(v_rider_payout_delivery_fee);
  END IF;

  IF p_payment_method = 'cash' THEN
    v_cash_service_fee := round(v_subtotal * 0.10);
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
