-- Ruleta de premios: viernes descuentos, domingo créditos.
--
-- Los premios son cupones comunes, no un mecanismo nuevo: validate_coupon ya
-- sabe de porcentajes con tope, montos fijos, envío gratis, mínimo de compra y
-- un solo uso. La ruleta sólo elige cuál y lo crea a nombre de una persona, y
-- el checkout lo aplica sin enterarse de que salió de un sorteo.
--
-- POR QUÉ EL SORTEO VIVE ACÁ Y NO EN EL CLIENTE. Si el premio lo eligiera el
-- navegador, cualquiera abre las herramientas de desarrollo y se autoasigna el
-- 50%. Acá el cliente pide "girar" y recibe un resultado ya decidido; la
-- animación de la rueda es puro adorno que frena donde el servidor dijo.
--
-- LOS DÍAS. Viernes y domingo se evalúan en hora argentina, no en UTC: a las 21
-- de un viernes el servidor ya está en sábado UTC y la ruleta se habría apagado
-- tres horas antes de tiempo, justo en el pico de pedidos.

CREATE TYPE wheel_kind AS ENUM ('viernes', 'creditos');

CREATE TABLE IF NOT EXISTS public.wheel_spins (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind        wheel_kind NOT NULL,
  -- Sólo para 'creditos': el pedido del domingo que habilitó este giro.
  order_id    uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  coupon_id   uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  prize_label text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Un giro por pedido del domingo. Es la regla que evita que alguien gire diez
-- veces con el mismo pedido, y va en la base y no en el código porque es la
-- única capa que no se puede saltear.
CREATE UNIQUE INDEX IF NOT EXISTS wheel_spins_un_giro_por_pedido
  ON public.wheel_spins (order_id) WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS wheel_spins_usuario_fecha
  ON public.wheel_spins (user_id, kind, created_at DESC);

ALTER TABLE public.wheel_spins ENABLE ROW LEVEL SECURITY;

-- Cada uno ve sus giros. La escritura entra sólo por wheel_spin().
DROP POLICY IF EXISTS wheel_spins_select_propio ON public.wheel_spins;
CREATE POLICY wheel_spins_select_propio ON public.wheel_spins
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());


-- Los premios de cada ruleta, con su peso. Suman 100 en las dos.
-- Cambiar acá cambia la ruleta entera: no hay copia de esto en el frontend,
-- que los pide por wheel_config() para dibujarlos.
CREATE OR REPLACE FUNCTION public.wheel_prizes(p_kind wheel_kind)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT CASE p_kind
    WHEN 'viernes' THEN '[
      {"peso":35,"label":"10% de descuento","tipo":"percentage","valor":10,"tope":null,"minimo":null},
      {"peso":34,"label":"15% de descuento","tipo":"percentage","valor":15,"tope":2000,"minimo":null},
      {"peso":15,"label":"Envío gratis","tipo":"free_delivery","valor":0,"tope":null,"minimo":null},
      {"peso":15,"label":"20% de descuento","tipo":"percentage","valor":20,"tope":2000,"minimo":null},
      {"peso":1,"label":"50% de descuento","tipo":"percentage","valor":50,"tope":5000,"minimo":null}
    ]'::jsonb
    ELSE '[
      {"peso":50,"label":"$1.000 de crédito","tipo":"fixed_amount","valor":1000,"tope":null,"minimo":null},
      {"peso":30,"label":"$2.000 de crédito","tipo":"fixed_amount","valor":2000,"tope":null,"minimo":12000},
      {"peso":15,"label":"$3.000 de crédito","tipo":"fixed_amount","valor":3000,"tope":null,"minimo":20000},
      {"peso":5,"label":"$5.000 de crédito","tipo":"fixed_amount","valor":5000,"tope":null,"minimo":25000}
    ]'::jsonb
  END;
$function$;


-- Qué puede girar la persona ahora mismo. Lo consume la pantalla de la ruleta.
CREATE OR REPLACE FUNCTION public.wheel_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user   uuid := auth.uid();
  v_hoy    date;
  v_dow    int;
  v_giro_viernes boolean;
  v_vouchers int;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('logueado', false);
  END IF;

  v_hoy := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_dow := EXTRACT(ISODOW FROM v_hoy);  -- 5 = viernes, 7 = domingo

  -- Un giro por semana. date_trunc('week') arranca el lunes, así que el
  -- viernes siempre cae dentro de la semana en curso.
  SELECT EXISTS (
    SELECT 1 FROM wheel_spins
    WHERE user_id = v_user AND kind = 'viernes'
      AND created_at >= date_trunc('week', now() AT TIME ZONE 'America/Argentina/Buenos_Aires')
  ) INTO v_giro_viernes;

  -- Vouchers pendientes: pedidos hechos un domingo que todavía no se giraron.
  -- Se excluyen los que murieron antes de existir de verdad (pago abandonado,
  -- cancelados, rechazados): sin eso, un checkout abandonado regalaba un giro.
  SELECT count(*) INTO v_vouchers
  FROM orders o
  WHERE o.customer_id = v_user
    AND EXTRACT(ISODOW FROM (o.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')) = 7
    AND o.status NOT IN ('pending_payment','cancelled','rejected_by_business')
    AND NOT EXISTS (SELECT 1 FROM wheel_spins w WHERE w.order_id = o.id);

  RETURN jsonb_build_object(
    'logueado', true,
    'dia', v_dow,
    'viernes', jsonb_build_object(
      'disponible', v_dow = 5 AND NOT v_giro_viernes,
      'ya_giro_esta_semana', v_giro_viernes,
      'premios', wheel_prizes('viernes')
    ),
    'creditos', jsonb_build_object(
      'vouchers', v_vouchers,
      'premios', wheel_prizes('creditos')
    )
  );
END
$function$;


-- Gira. Devuelve el premio y el código del cupón que quedó a su nombre.
CREATE OR REPLACE FUNCTION public.wheel_spin(p_kind wheel_kind)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user     uuid := auth.uid();
  v_hoy      date;
  v_dow      int;
  v_order    uuid;
  v_premios  jsonb;
  v_tirada   int;
  v_acum     int := 0;
  v_premio   jsonb;
  v_codigo   text;
  v_cupon    uuid;
  v_vence    timestamptz;
  v_p        jsonb;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Tenés que iniciar sesión.' USING ERRCODE = '28000';
  END IF;

  v_hoy := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_dow := EXTRACT(ISODOW FROM v_hoy);

  IF p_kind = 'viernes' THEN
    IF v_dow <> 5 THEN
      RAISE EXCEPTION 'La ruleta de descuentos abre los viernes.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM wheel_spins
      WHERE user_id = v_user AND kind = 'viernes'
        AND created_at >= date_trunc('week', now() AT TIME ZONE 'America/Argentina/Buenos_Aires')
    ) THEN
      RAISE EXCEPTION 'Ya giraste esta semana. Volvé el viernes que viene.';
    END IF;
    -- El premio del viernes vale sólo ese viernes: es lo que hace que se use
    -- hoy y no que quede guardado para cuando convenga.
    v_vence := ((v_hoy + 1)::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires');
  ELSE
    -- Toma el pedido del domingo más viejo que todavía no se giró. FOR UPDATE
    -- para que dos toques seguidos del botón no consuman el mismo voucher.
    SELECT o.id INTO v_order
    FROM orders o
    WHERE o.customer_id = v_user
      AND EXTRACT(ISODOW FROM (o.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')) = 7
      AND o.status NOT IN ('pending_payment','cancelled','rejected_by_business')
      AND NOT EXISTS (SELECT 1 FROM wheel_spins w WHERE w.order_id = o.id)
    ORDER BY o.created_at
    LIMIT 1
    FOR UPDATE OF o;

    IF v_order IS NULL THEN
      RAISE EXCEPTION 'No tenés giros disponibles. Pedí un domingo y te ganás uno.';
    END IF;
    v_vence := now() + interval '15 days';
  END IF;

  -- Sorteo por peso acumulado.
  v_premios := wheel_prizes(p_kind);
  v_tirada  := floor(random() * 100)::int;  -- 0..99, los pesos suman 100
  FOR v_p IN SELECT * FROM jsonb_array_elements(v_premios) LOOP
    v_acum := v_acum + (v_p->>'peso')::int;
    IF v_tirada < v_acum THEN
      v_premio := v_p;
      EXIT;
    END IF;
  END LOOP;
  -- Red de seguridad por si los pesos no suman 100 tras una edición.
  IF v_premio IS NULL THEN
    v_premio := v_premios->0;
  END IF;

  v_codigo := 'RULETA-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 8));

  INSERT INTO coupons (
    code, description, type, value, min_order_amount, max_discount,
    max_uses, max_uses_per_user, valid_from, valid_until, is_active
  ) VALUES (
    v_codigo,
    v_premio->>'label',
    (v_premio->>'tipo')::coupon_type,
    (v_premio->>'valor')::numeric,
    NULLIF(v_premio->>'minimo','null')::numeric,
    NULLIF(v_premio->>'tope','null')::numeric,
    1, 1, now(), v_vence, true
  )
  RETURNING id INTO v_cupon;

  INSERT INTO wheel_spins (user_id, kind, order_id, coupon_id, prize_label)
  VALUES (v_user, p_kind, v_order, v_cupon, v_premio->>'label');

  RETURN jsonb_build_object(
    'ok', true,
    'label', v_premio->>'label',
    'codigo', v_codigo,
    'vence', v_vence,
    'minimo', NULLIF(v_premio->>'minimo','null'),
    'indice', (SELECT ord - 1 FROM jsonb_array_elements(v_premios) WITH ORDINALITY t(val, ord)
                WHERE val->>'label' = v_premio->>'label' LIMIT 1)
  );
END
$function$;

REVOKE ALL ON FUNCTION public.wheel_spin(wheel_kind) FROM public;
REVOKE ALL ON FUNCTION public.wheel_status() FROM public;
GRANT EXECUTE ON FUNCTION public.wheel_spin(wheel_kind) TO authenticated;
GRANT EXECUTE ON FUNCTION public.wheel_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.wheel_prizes(wheel_kind) TO anon, authenticated;
