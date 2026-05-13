
-- 1. Optional per-business delivery radius (km). NULL = no business-level cap.
alter table public.businesses
  add column if not exists delivery_radius_km numeric;

comment on column public.businesses.delivery_radius_km is
  'Max delivery distance (km) the business will accept from its own location. NULL = no business cap; platform service_radius_km still applies.';

-- 2. Make calc_delivery_fee read from platform_settings instead of hard-coded numbers.
create or replace function public.calc_delivery_fee(distance_km numeric)
returns numeric
language plpgsql
stable
parallel safe
set search_path = 'public'
as $$
declare
  v_base numeric;
  v_base_radius numeric;
  v_per_km numeric;
  v_extra numeric;
begin
  if distance_km is null then return null; end if;

  select (value)::text::numeric into v_base
    from platform_settings where key = 'delivery_fee_base';
  select (value)::text::numeric into v_base_radius
    from platform_settings where key = 'delivery_fee_base_radius_km';
  select (value)::text::numeric into v_per_km
    from platform_settings where key = 'delivery_fee_per_km';

  v_base := coalesce(v_base, 800);
  v_base_radius := coalesce(v_base_radius, 2);
  v_per_km := coalesce(v_per_km, 300);

  if distance_km <= v_base_radius then
    return v_base;
  end if;

  v_extra := (distance_km - v_base_radius) * v_per_km;
  return 50 * ceil((v_base + v_extra) / 50.0);
end;
$$;

-- 3. Distance validation helper.
create or replace function public.validate_delivery_distance(
  p_business_id uuid,
  p_address_loc geography
)
returns numeric
language plpgsql
stable
set search_path = 'public'
as $$
declare
  v_business_loc geography;
  v_business_radius numeric;
  v_city_center jsonb;
  v_service_radius numeric;
  v_distance_from_business_km numeric;
  v_distance_from_center_km numeric;
begin
  select location, delivery_radius_km
    into v_business_loc, v_business_radius
    from businesses where id = p_business_id;
  if v_business_loc is null then
    raise exception 'Comercio sin ubicación configurada.';
  end if;

  select value into v_city_center
    from platform_settings where key = 'city_center_location';
  select (value)::text::numeric into v_service_radius
    from platform_settings where key = 'service_radius_km';
  v_service_radius := coalesce(v_service_radius, 15);

  v_distance_from_business_km := round(
    (ST_Distance(v_business_loc, p_address_loc) / 1000.0 * 1.3)::numeric,
    2
  );

  if v_city_center is not null then
    v_distance_from_center_km := round(
      (ST_Distance(
        ST_SetSRID(ST_MakePoint(
          (v_city_center->>'lng')::double precision,
          (v_city_center->>'lat')::double precision
        ), 4326)::geography,
        p_address_loc
      ) / 1000.0)::numeric,
      2
    );
    if v_distance_from_center_km > v_service_radius then
      raise exception 'Tu dirección está fuera de la zona de cobertura de Piki (% km del centro). Cobertura: % km.', v_distance_from_center_km, v_service_radius;
    end if;
  end if;

  if v_business_radius is not null and v_distance_from_business_km > v_business_radius then
    raise exception 'Este comercio no entrega a tu dirección. Distancia: % km · Alcance del comercio: % km.', v_distance_from_business_km, v_business_radius;
  end if;

  return v_distance_from_business_km;
end;
$$;

-- 4. Patch create_order to use the validator.
create or replace function public.create_order(
  p_business_id uuid,
  p_items jsonb,
  p_payment_method payment_method,
  p_address_id uuid default null,
  p_new_address jsonb default null,
  p_customer_notes text default null,
  p_cash_change_for numeric default null
)
returns uuid
language plpgsql
set search_path to 'public'
as $function$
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

  v_delivery_fee := calc_delivery_fee(v_distance_km);
  v_total := v_subtotal + v_delivery_fee;
  v_commission := ROUND(v_subtotal * v_business.commission_rate / 100.0, 2);
  v_payout := v_subtotal - v_commission;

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
    'pending'::payment_status,
    p_customer_notes,
    p_cash_change_for
  )
  RETURNING id INTO v_order_id;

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
$function$;

-- 5. Quote RPC for the checkout page.
create or replace function public.quote_delivery(
  p_business_id uuid,
  p_address_id uuid default null,
  p_lat double precision default null,
  p_lng double precision default null
)
returns jsonb
language plpgsql
stable
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_loc geography;
  v_distance_km numeric;
  v_fee numeric;
begin
  if p_address_id is not null then
    select location into v_loc
      from addresses
      where id = p_address_id and (v_user is null or user_id = v_user);
    if v_loc is null then
      return jsonb_build_object('ok', false, 'error', 'Dirección no válida.');
    end if;
  elsif p_lat is not null and p_lng is not null then
    v_loc := ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography;
  else
    return jsonb_build_object('ok', false, 'error', 'Falta dirección.');
  end if;

  begin
    v_distance_km := validate_delivery_distance(p_business_id, v_loc);
  exception when others then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;

  v_fee := calc_delivery_fee(v_distance_km);
  return jsonb_build_object(
    'ok', true,
    'distance_km', v_distance_km,
    'delivery_fee', v_fee
  );
end;
$$;

grant execute on function public.calc_delivery_fee(numeric) to anon, authenticated;
grant execute on function public.validate_delivery_distance(uuid, geography) to anon, authenticated;
grant execute on function public.quote_delivery(uuid, uuid, double precision, double precision) to anon, authenticated;
