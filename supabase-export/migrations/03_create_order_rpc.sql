
-- Helper: extract lat/lng from a geography(Point) column
CREATE OR REPLACE FUNCTION public.geog_lat(g geography) RETURNS double precision
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT ST_Y(g::geometry)
$$;

CREATE OR REPLACE FUNCTION public.geog_lng(g geography) RETURNS double precision
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT ST_X(g::geometry)
$$;

-- Delivery fee: $800 base covers up to 2km, then $300/km, rounded up to $50
CREATE OR REPLACE FUNCTION public.calc_delivery_fee(distance_km numeric)
RETURNS numeric LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE
    WHEN distance_km IS NULL OR distance_km <= 2 THEN 800
    ELSE 50 * CEIL((800 + (distance_km - 2) * 300) / 50.0)
  END;
$$;

-- Atomic order creation. Resolves prices server-side, computes distance from
-- delivery address to business, derives commission/payout, inserts order
-- and order_items. Optionally inserts a new address. Returns the new order_id.
CREATE OR REPLACE FUNCTION public.create_order(
  p_business_id uuid,
  p_items jsonb,                  -- [{product_id, quantity, notes?}]
  p_payment_method payment_method,
  p_address_id uuid DEFAULT NULL,
  p_new_address jsonb DEFAULT NULL, -- {label,street,number,apartment?,neighborhood?,reference?,lat,lng,is_default?}
  p_customer_notes text DEFAULT NULL,
  p_cash_change_for numeric DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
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
  v_commission numeric;
  v_payout numeric;
  v_order_id uuid;
  v_item jsonb;
  v_product products%ROWTYPE;
  v_qty integer;
  v_line_subtotal numeric;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Tenés que iniciar sesión.' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_business FROM businesses WHERE id = p_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Comercio no encontrado.'; END IF;
  IF v_business.status <> 'active' THEN
    RAISE EXCEPTION 'El comercio no está activo.';
  END IF;
  IF NOT v_business.is_open_now THEN
    RAISE EXCEPTION 'El comercio está cerrado.';
  END IF;

  -- Resolve delivery address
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

  -- Snapshot address for the order (immutable record)
  SELECT to_jsonb(a) - 'location' || jsonb_build_object(
    'lat', geog_lat(a.location), 'lng', geog_lng(a.location)
  )
  INTO v_address_snapshot
  FROM addresses a WHERE id = v_address_id;

  -- Subtotal: re-price every line from the products table
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El carrito está vacío.';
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
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1));
    v_subtotal := v_subtotal + v_product.price * v_qty;
  END LOOP;

  IF v_business.min_order_amount IS NOT NULL
     AND v_business.min_order_amount > 0
     AND v_subtotal < v_business.min_order_amount THEN
    RAISE EXCEPTION 'El monto mínimo de este comercio es %', v_business.min_order_amount;
  END IF;

  -- Distance + delivery fee. Road-correction factor applied (1.3x).
  v_distance_km := ROUND(
    (ST_Distance(v_business.location, v_address_loc) / 1000.0 * 1.3)::numeric,
    2
  );
  v_delivery_fee := calc_delivery_fee(v_distance_km);
  v_total := v_subtotal + v_delivery_fee;
  v_commission := ROUND(v_subtotal * v_business.commission_rate / 100.0, 2);
  v_payout := v_subtotal - v_commission;

  -- Insert order. Cash skips the payment step; Mercado Pago waits.
  INSERT INTO orders (
    customer_id, business_id, delivery_address_id, delivery_address_snapshot,
    subtotal, delivery_fee, total, commission_amount, business_payout,
    distance_km, status, payment_method, payment_status,
    customer_notes, cash_change_for
  ) VALUES (
    v_user, p_business_id, v_address_id, v_address_snapshot,
    v_subtotal, v_delivery_fee, v_total, v_commission, v_payout,
    v_distance_km,
    CASE WHEN p_payment_method = 'cash'
         THEN 'pending_business'::order_status
         ELSE 'pending_payment'::order_status
    END,
    p_payment_method,
    CASE WHEN p_payment_method = 'cash'
         THEN 'pending'::payment_status
         ELSE 'pending'::payment_status
    END,
    p_customer_notes,
    p_cash_change_for
  )
  RETURNING id INTO v_order_id;

  -- Insert items
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_product FROM products
    WHERE id = (v_item->>'product_id')::uuid;
    v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::integer, 1));
    v_line_subtotal := v_product.price * v_qty;
    INSERT INTO order_items (
      order_id, product_id, product_name, product_image_url,
      quantity, unit_price, subtotal, notes
    ) VALUES (
      v_order_id, v_product.id, v_product.name, v_product.image_url,
      v_qty, v_product.price, v_line_subtotal, v_item->>'notes'
    );
  END LOOP;

  RETURN v_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_order(uuid, jsonb, payment_method, uuid, jsonb, text, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.calc_delivery_fee(numeric) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.geog_lat(geography) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.geog_lng(geography) TO authenticated, anon;
