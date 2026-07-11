-- Dos condiciones de carrera encontradas en la revisión de errores:
--
-- 1) rider_mark_delivered validaba el estado del pedido con un SELECT y
--    después lo actualizaba con un UPDATE sin repetir el filtro de estado
--    (a diferencia de todas las demás transiciones, que hacen el check y el
--    UPDATE en una sola sentencia atómica). Dos llamadas concurrentes (doble
--    tap con conexión inestable, retry del cliente tras timeout) podían pasar
--    ambas el SELECT antes de que cualquiera hiciera commit, y las dos
--    ejecutaban el UPDATE final sin guarda — el pedido quedaba bien, pero
--    riders.total_deliveries se incrementaba dos veces por una sola entrega.
--
-- 2) validate_coupon leía uses_count/max_uses y contaba coupon_usages con
--    SELECTs simples sin lock. create_order incrementaba uses_count sin
--    volver a chequear el límite. Dos checkouts concurrentes con el mismo
--    cupón (dos pestañas, o dos usuarios con un cupón de uso limitado)
--    podían pasar ambos la validación antes de que cualquiera hiciera commit
--    y aplicar el descuento más veces de las permitidas.

CREATE OR REPLACE FUNCTION public.rider_mark_delivered(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
declare
  v_rider_id uuid;
  v_rider_loc geography;
  v_order orders;
  v_addr_loc geography;
  v_distance_m numeric;
  v_addr_snap jsonb;
begin
  select id, current_location into v_rider_id, v_rider_loc from riders
    where user_id = auth.uid();
  if v_rider_id is null then
    raise exception 'Tu cuenta de rider no está activa.';
  end if;

  select * into v_order from orders
    where id = p_order_id
      and rider_id = v_rider_id
      and status in ('picked_up'::order_status, 'in_transit'::order_status);
  if not found then
    raise exception 'No podés marcar este pedido como entregado.';
  end if;

  -- Build the delivery address geog from the snapshot stored on the order.
  v_addr_snap := v_order.delivery_address_snapshot;
  if v_addr_snap ? 'lat' and v_addr_snap ? 'lng' then
    v_addr_loc := ST_SetSRID(ST_MakePoint(
      (v_addr_snap->>'lng')::double precision,
      (v_addr_snap->>'lat')::double precision
    ), 4326)::geography;
  end if;

  -- Block only when we have both points and they're far apart. Missing GPS
  -- on the rider side (no permission, indoors, etc.) doesn't block — we
  -- can't enforce against good-faith offline scenarios.
  if v_rider_loc is not null and v_addr_loc is not null then
    v_distance_m := ST_Distance(v_rider_loc, v_addr_loc);
    if v_distance_m > 1000 then
      raise exception 'Tenés que estar cerca de la dirección de entrega para marcar el pedido como entregado (estás a % m).', round(v_distance_m);
    end if;
  end if;

  -- Repite el mismo filtro de estado del SELECT de arriba en el UPDATE final
  -- para que sea atómico: si dos llamadas concurrentes llegan hasta acá, solo
  -- una encuentra la fila todavía en picked_up/in_transit y gana.
  update orders set status='delivered'::order_status,
                    delivered_at=now(),
                    payment_status = case when payment_method='cash' then 'paid'::payment_status
                                          else payment_status end
  where id = p_order_id
    and rider_id = v_rider_id
    and status in ('picked_up'::order_status, 'in_transit'::order_status)
  returning * into v_order;

  if not found then
    raise exception 'No podés marcar este pedido como entregado.';
  end if;

  update riders set total_deliveries = total_deliveries + 1,
                    availability = 'online'
    where id = v_rider_id;
  return v_order;
end;
$$;

CREATE OR REPLACE FUNCTION public.validate_coupon(p_code text, p_subtotal numeric)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_coupon coupons%ROWTYPE;
  v_user_uses int;
  v_discount numeric := 0;
  v_free_delivery boolean := false;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tenés que iniciar sesión.');
  END IF;

  -- FOR UPDATE serializa checkouts concurrentes con el mismo cupón: la
  -- segunda transacción concurrente espera a que la primera haga commit (que
  -- ya incrementó uses_count e insertó su coupon_usages) antes de leer los
  -- contadores, así que ve el estado real y no puede pasarse del límite.
  SELECT * INTO v_coupon FROM coupons WHERE upper(code) = upper(p_code) FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Cupón inválido.');
  END IF;

  IF NOT v_coupon.is_active THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Este cupón ya no está activo.');
  END IF;

  IF v_coupon.valid_from IS NOT NULL AND now() < v_coupon.valid_from THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Este cupón todavía no se puede usar.');
  END IF;

  IF v_coupon.valid_until IS NOT NULL AND now() > v_coupon.valid_until THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Este cupón venció.');
  END IF;

  IF v_coupon.max_uses IS NOT NULL AND v_coupon.uses_count >= v_coupon.max_uses THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Este cupón alcanzó el máximo de usos.');
  END IF;

  IF v_coupon.min_order_amount IS NOT NULL AND p_subtotal < v_coupon.min_order_amount THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Necesitás un subtotal mínimo de $' || v_coupon.min_order_amount::text || ' para usar este cupón.'
    );
  END IF;

  IF v_coupon.max_uses_per_user IS NOT NULL THEN
    SELECT count(*) INTO v_user_uses FROM coupon_usages
    WHERE coupon_id = v_coupon.id AND user_id = v_user;
    IF v_user_uses >= v_coupon.max_uses_per_user THEN
      RETURN jsonb_build_object('ok', false, 'error', 'Ya usaste este cupón.');
    END IF;
  END IF;

  IF v_coupon.type = 'percentage' THEN
    v_discount := ROUND(p_subtotal * v_coupon.value / 100.0, 2);
    IF v_coupon.max_discount IS NOT NULL AND v_discount > v_coupon.max_discount THEN
      v_discount := v_coupon.max_discount;
    END IF;
  ELSIF v_coupon.type = 'fixed_amount' THEN
    v_discount := LEAST(v_coupon.value, p_subtotal);
  ELSIF v_coupon.type = 'free_delivery' THEN
    v_discount := 0;
    v_free_delivery := true;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'coupon_id', v_coupon.id,
    'code', v_coupon.code,
    'discount', v_discount,
    'free_delivery', v_free_delivery,
    'description', v_coupon.description,
    'type', v_coupon.type
  );
END;
$$;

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
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_business businesses%ROWTYPE;
  v_address_id uuid := p_address_id;
  v_address_loc geography;
  v_address_snapshot jsonb;
  v_subtotal numeric := 0;
  v_distance_km numeric;
  v_delivery_fee numeric;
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
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Tenés que iniciar sesión.' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_business FROM businesses WHERE id = p_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Comercio no encontrado.'; END IF;
  IF v_business.status <> 'active' THEN
    RAISE EXCEPTION 'El comercio no está activo.';
  END IF;
  IF NOT v_is_scheduled AND NOT v_business.is_open_now THEN
    RAISE EXCEPTION 'El comercio está cerrado.';
  END IF;
  IF v_is_scheduled THEN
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

  v_total := GREATEST(0, v_subtotal + v_delivery_fee - v_discount);

  v_effective_rate := effective_commission_rate(v_business);
  v_commission := ROUND(v_subtotal * v_effective_rate / 100.0, 2);
  v_payout := v_subtotal - v_commission;

  INSERT INTO orders (
    customer_id, business_id, delivery_address_id, delivery_address_snapshot,
    subtotal, delivery_fee, total, commission_amount, business_payout,
    distance_km, status, payment_method, payment_status,
    customer_notes, cash_change_for,
    is_scheduled, scheduled_for,
    discount, coupon_id
  ) VALUES (
    v_user, p_business_id, v_address_id, v_address_snapshot,
    v_subtotal, v_delivery_fee, v_total, v_commission, v_payout,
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

    -- Re-chequea el límite acá también: validate_coupon ya tomó el lock de
    -- la fila del cupón (FOR UPDATE) y lo sostiene hasta el commit de esta
    -- transacción, así que esto es sobre todo defensa en profundidad por si
    -- en el futuro se separa la validación del create_order.
    UPDATE coupons SET uses_count = uses_count + 1
      WHERE id = v_coupon_id AND (max_uses IS NULL OR uses_count < max_uses);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Este cupón alcanzó el máximo de usos.';
    END IF;
  END IF;

  RETURN v_order_id;
END;
$$;
