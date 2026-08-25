-- Cupones que crea el comercio y paga el comercio.
--
-- OJO, LEER ANTES DE USAR ESTO COMO REFERENCIA: la función quedó APAGADA el
-- mismo día. El dueño de Piki decidió que el comercio NO crea cupones —lo que
-- quería era el precio tachado por producto, que es la migración 136—, así que
-- 136 le revoca el permiso de ejecución a business_upsert_coupon y
-- business_delete_coupon, y la pantalla del panel no existe más.
--
-- Lo de acá abajo sigue aplicado y es correcto, pero está dormido: sin una fila
-- en coupons con business_id, la rama nueva de create_order y de la ruta de
-- Mercado Pago no se ejecuta nunca. Se dejó en vez de revertirlo porque
-- deshacer la cirugía sobre create_order y sobre el reparto de plata era más
-- riesgo que dejarlo inerte. Si algún día se retoma, alcanza con volver a dar
-- el GRANT y rehacer la pantalla.
--
-- Lo que NO está dormido y conviene conservar: el índice único sobre
-- upper(code), que arregla un bug viejo de verdad (validate_coupon buscaba con
-- upper() contra un índice sensible a mayúsculas, así que con "promo10" y
-- "PROMO10" cargados agarraba uno cualquiera sin fallar).
--
-- Hasta hoy todos los cupones eran de Piki: los creaba sólo el admin y el
-- descuento salía entero del bolsillo de la plataforma (26 de 123 pedidos,
-- $67.175). El comercio que quería hacer "10% los martes" tenía que pedirlo.
--
-- La regla, decidida por el dueño el 24/08/2026:
--   la comisión se cobra sobre lo que el comercio EFECTIVAMENTE cobró.
--
-- Eso cubre los dos casos sin excepciones:
--   cupón de Piki (business_id NULL) -> el comercio cobra el precio completo
--     porque Piki tapa el hueco  => comisión sobre el subtotal. IGUAL QUE HOY.
--   cupón del comercio             -> el comercio cobra menos
--     => comisión sobre (subtotal - descuento), y el descuento sale de su pago.
--
-- TODO lo que existe hoy queda con business_id NULL, así que ni un pedido
-- viejo ni un cupón viejo cambia de cuenta.

-- ── 1. La columna que parte las aguas ────────────────────────────────────
ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_coupons_business
  ON public.coupons(business_id) WHERE business_id IS NOT NULL;

-- El envío gratis NO puede ser un cupón del comercio. El subsidio no sale del
-- descuento (v_discount queda en 0): baja lo que paga el cliente pero al
-- repartidor se le sigue debiendo la tarifa completa, y esa diferencia la pone
-- Piki. O sea que el comercio armaría la promo, se llevaría el tráfico, y el
-- envío lo pagaría la plataforma. Se prohíbe en la base y no sólo en el
-- formulario, porque acá la plata es real.
ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS coupons_comercio_sin_envio_gratis;
ALTER TABLE public.coupons ADD CONSTRAINT coupons_comercio_sin_envio_gratis
  CHECK (business_id IS NULL OR type <> 'free_delivery'::coupon_type);

-- El único índice era UNIQUE(code), sensible a mayúsculas, pero validate_coupon
-- busca con upper(code) y hace SELECT INTO sin LIMIT: si existieran "promo10" y
-- "PROMO10", agarraba UNO CUALQUIERA sin fallar. Con un solo creador nunca pasó;
-- con 25 comercios inventando códigos era cuestión de tiempo, y aplicar el cupón
-- equivocado significa descontarle el pago al comercio equivocado.
-- Verificado antes de crearlo: hoy no hay ningún par que choque.
CREATE UNIQUE INDEX IF NOT EXISTS coupons_code_upper_key
  ON public.coupons (upper(code));

-- Quién bancó el descuento, congelado en el pedido.
--
-- No se deduce del cupón al momento de cobrar: entre que se crea el pedido y
-- que se reintenta el pago, el comercio puede editar o borrar su cupón, y el
-- reparto de un pedido viejo cambiaría solo. Esto es una foto, como
-- delivery_address_snapshot.
--
-- DEFAULT false = "lo puso Piki", que es lo que valía para los 123 pedidos que
-- ya existen.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS discount_by_business boolean NOT NULL DEFAULT false;

-- ── 2. El comercio ve sus propios cupones ────────────────────────────────
-- La única policy de lectura era "cualquiera ve los activos", así que el dueño
-- no podía ver los suyos pausados. Escribir sigue siendo sólo por RPC.
DROP POLICY IF EXISTS coupons_owner_read ON public.coupons;
CREATE POLICY coupons_owner_read ON public.coupons FOR SELECT
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()));

-- ── 3. validate_coupon ahora sabe en qué comercio se está usando ─────────
CREATE OR REPLACE FUNCTION public.validate_coupon(
  p_code text,
  p_subtotal numeric,
  p_business_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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

  SELECT * INTO v_coupon FROM coupons WHERE upper(code) = upper(p_code) FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Cupón inválido.');
  END IF;

  -- El chequeo nuevo. Un cupón de un comercio sólo vale en ESE comercio; los
  -- de Piki (business_id NULL) valen en todos, como siempre.
  IF v_coupon.business_id IS NOT NULL
     AND v_coupon.business_id IS DISTINCT FROM p_business_id THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Este cupón es de otro comercio.'
    );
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
    'type', v_coupon.type,
    -- Nuevo: quién banca el descuento. NULL = Piki.
    'business_id', v_coupon.business_id
  );
END;
$function$;

-- La versión de dos argumentos NO se borra: la llama el checkout desplegado en
-- este momento, y entre que corre la migración y sale el deploy hay minutos en
-- los que alguien puede estar tipeando un cupón. Pasa a delegar con comercio
-- NULL, que en la función de arriba rechaza cualquier cupón de comercio: lo
-- peor que puede pasar en esa ventana es que un cupón nuevo no se acepte
-- todavía, nunca que se aplique donde no va.
CREATE OR REPLACE FUNCTION public.validate_coupon(p_code text, p_subtotal numeric)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT public.validate_coupon(p_code, p_subtotal, NULL::uuid);
$function$;

-- ── 4. create_order ──────────────────────────────────────────────────────
-- Siete reemplazos de texto sobre la definición viva, cada uno con su
-- comprobación. create_order tiene 260 líneas y es la función que mueve la
-- plata de cada pedido: copiarla entera para cambiar cinco líneas es la forma
-- más probable de introducir una diferencia sin querer. Si alguna subcadena no
-- está donde se espera, ABORTA y no se aplica nada.
DO $mig$
DECLARE
  v_firma constant text :=
    'public.create_order(uuid,jsonb,payment_method,uuid,jsonb,text,numeric,timestamp with time zone,text)';
  d text;
  previo text;
BEGIN
  SELECT pg_get_functiondef(v_firma::regprocedure) INTO d;

  -- (1) Una variable para acordarse de quién es el cupón.
  previo := d;
  d := replace(d,
    '  v_coupon_id uuid := NULL;',
    '  v_coupon_id uuid := NULL;' || E'\n' ||
    '  v_coupon_business uuid := NULL;');
  IF d = previo THEN RAISE EXCEPTION 'create_order: no se encontró el DECLARE de v_coupon_id'; END IF;

  -- (2) Validar el cupón contra ESTE comercio.
  previo := d;
  d := replace(d,
    'validate_coupon(p_coupon_code, v_subtotal)',
    'validate_coupon(p_coupon_code, v_subtotal, p_business_id)');
  IF d = previo THEN RAISE EXCEPTION 'create_order: no se encontró la llamada a validate_coupon'; END IF;

  -- (3) Guardarse el dueño del cupón.
  previo := d;
  d := replace(d,
    '    v_coupon_id := (v_coupon_result->>''coupon_id'')::uuid;',
    '    v_coupon_id := (v_coupon_result->>''coupon_id'')::uuid;' || E'\n' ||
    '    v_coupon_business := (v_coupon_result->>''business_id'')::uuid;');
  IF d = previo THEN RAISE EXCEPTION 'create_order: no se encontró la asignación de v_coupon_id'; END IF;

  -- (4) La comisión, sobre lo que el comercio realmente cobró.
  --     GREATEST(0, ...) por si un cupón mal cargado supera el subtotal: el
  --     piso es que el comercio cobre cero, nunca que quede debiendo.
  previo := d;
  d := replace(d,
    'v_commission := ROUND(v_subtotal * v_effective_rate / 100.0, 2);',
    'v_commission := ROUND(GREATEST(0, v_subtotal - CASE WHEN v_coupon_business IS NOT NULL THEN v_discount ELSE 0 END) * v_effective_rate / 100.0, 2);');
  IF d = previo THEN RAISE EXCEPTION 'create_order: no se encontró el cálculo de la comisión'; END IF;

  -- (5) El pago al comercio, con su propio descuento descontado.
  previo := d;
  d := replace(d,
    'v_payout := v_subtotal - v_commission;',
    'v_payout := GREATEST(0, v_subtotal - CASE WHEN v_coupon_business IS NOT NULL THEN v_discount ELSE 0 END) - v_commission;');
  IF d = previo THEN RAISE EXCEPTION 'create_order: no se encontró el cálculo del payout'; END IF;

  -- (6) y (7) La foto de quién bancó el descuento, en el INSERT.
  previo := d;
  d := replace(d,
    '    discount, coupon_id',
    '    discount, coupon_id, discount_by_business');
  IF d = previo THEN RAISE EXCEPTION 'create_order: no se encontró la lista de columnas del INSERT'; END IF;

  previo := d;
  d := replace(d,
    '    v_discount,' || E'\n' || '    v_coupon_id' || E'\n' || '  )',
    '    v_discount,' || E'\n' || '    v_coupon_id,' || E'\n' || '    (v_coupon_business IS NOT NULL)' || E'\n' || '  )');
  IF d = previo THEN RAISE EXCEPTION 'create_order: no se encontraron los valores del INSERT'; END IF;

  EXECUTE d;
END
$mig$;

-- ── 5. El guard congela también la columna nueva ─────────────────────────
-- Sin esto, el dueño de un comercio podría hacer UPDATE de discount_by_business
-- sobre su propio pedido y cambiar quién pagó el descuento después del hecho.
CREATE OR REPLACE FUNCTION public.guard_orders_financial_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR public.is_admin()
     OR current_setting('piki.bypass_order_guard', true) = 'on'
  THEN
    RETURN NEW;
  END IF;

  IF NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.total IS DISTINCT FROM OLD.total
     OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
     OR NEW.commission_amount IS DISTINCT FROM OLD.commission_amount
     OR NEW.business_payout IS DISTINCT FROM OLD.business_payout
     OR NEW.discount IS DISTINCT FROM OLD.discount
     OR NEW.discount_by_business IS DISTINCT FROM OLD.discount_by_business
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.business_id IS DISTINCT FROM OLD.business_id
     OR NEW.rider_payout_delivery_fee IS DISTINCT FROM OLD.rider_payout_delivery_fee
     OR NEW.cash_service_fee IS DISTINCT FROM OLD.cash_service_fee
     OR NEW.commission_debt_recovered IS DISTINCT FROM OLD.commission_debt_recovered
     OR NEW.commission_debtor IS DISTINCT FROM OLD.commission_debtor
     OR NEW.business_coupon_reimbursement IS DISTINCT FROM OLD.business_coupon_reimbursement
     OR NEW.business_coupon_reimbursed_at IS DISTINCT FROM OLD.business_coupon_reimbursed_at
     OR NEW.external_delivery_cost IS DISTINCT FROM OLD.external_delivery_cost
     OR NEW.external_delivery_by IS DISTINCT FROM OLD.external_delivery_by
     OR NEW.delivery_charged_online IS DISTINCT FROM OLD.delivery_charged_online
  THEN
    RAISE EXCEPTION 'No autorizado a modificar montos o partes del pedido.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;

-- ── 6. Alta y baja de cupones del comercio ───────────────────────────────
-- No se reusa admin_upsert_coupon a propósito: no acepta business_id (el cupón
-- nacería como de Piki y el descuento saldría del bolsillo equivocado, en
-- silencio) y su UPDATE es 'WHERE id = p_id' sin dueño, así que aflojarle el
-- assertAdmin dejaría a cualquier comercio editar Piki2500.
CREATE OR REPLACE FUNCTION public.business_upsert_coupon(
  p_business_id uuid,
  p_code text,
  p_description text,
  p_type coupon_type,
  p_value numeric,
  p_id uuid DEFAULT NULL,
  p_min_order_amount numeric DEFAULT NULL,
  p_max_uses integer DEFAULT NULL,
  p_max_uses_per_user integer DEFAULT 1,
  p_valid_until timestamptz DEFAULT NULL,
  p_is_active boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_code text := upper(btrim(p_code));
  v_id uuid;
BEGIN
  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM businesses WHERE id = p_business_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;

  IF v_code !~ '^[A-Z0-9]{3,24}$' THEN
    RAISE EXCEPTION 'El código tiene que tener entre 3 y 24 letras o números, sin espacios ni símbolos.';
  END IF;

  IF p_type NOT IN ('percentage', 'fixed_amount') THEN
    RAISE EXCEPTION 'El envío gratis lo pone Piki, no el comercio. Elegí un descuento en %% o en pesos.';
  END IF;

  -- El tope del 50% no es burocracia: un cero de más en el formulario deja
  -- pedidos regalados, y el que los paga es el comercio.
  IF p_type = 'percentage' AND (p_value < 1 OR p_value > 50) THEN
    RAISE EXCEPTION 'El descuento en porcentaje tiene que estar entre 1%% y 50%%.';
  END IF;
  IF p_type = 'fixed_amount' AND p_value <= 0 THEN
    RAISE EXCEPTION 'El descuento en pesos tiene que ser mayor a cero.';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO coupons (
      business_id, code, description, type, value,
      min_order_amount, max_uses, max_uses_per_user,
      valid_from, valid_until, is_active
    ) VALUES (
      p_business_id, v_code, NULLIF(btrim(p_description), ''), p_type, p_value,
      p_min_order_amount, p_max_uses, COALESCE(p_max_uses_per_user, 1),
      now(), p_valid_until, COALESCE(p_is_active, true)
    )
    RETURNING id INTO v_id;
  ELSE
    -- El filtro por business_id es lo que impide que un dueño mande el id de
    -- un cupón ajeno y lo edite.
    UPDATE coupons SET
      code = v_code,
      description = NULLIF(btrim(p_description), ''),
      type = p_type,
      value = p_value,
      min_order_amount = p_min_order_amount,
      max_uses = p_max_uses,
      max_uses_per_user = COALESCE(p_max_uses_per_user, 1),
      valid_until = p_valid_until,
      is_active = COALESCE(p_is_active, true)
    WHERE id = p_id AND business_id = p_business_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Ese cupón no existe o no es de este comercio.';
    END IF;
  END IF;

  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.business_delete_coupon(
  p_business_id uuid,
  p_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_usos int;
BEGIN
  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM businesses WHERE id = p_business_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;

  SELECT count(*) INTO v_usos FROM coupon_usages WHERE coupon_id = p_id;
  IF v_usos > 0 THEN
    -- Borrarlo se llevaría puesto el historial: coupon_usages y orders.coupon_id
    -- apuntan acá, y los pedidos viejos tienen que poder explicar su descuento.
    UPDATE coupons SET is_active = false
      WHERE id = p_id AND business_id = p_business_id;
    RETURN;
  END IF;

  DELETE FROM coupons WHERE id = p_id AND business_id = p_business_id;
END;
$function$;

-- Las llama el servidor con la sesión del dueño (necesitan auth.uid()), así que
-- authenticated sí puede ejecutarlas — el permiso real lo decide el chequeo de
-- dueño de adentro. anon no tiene nada que hacer acá.
REVOKE ALL ON FUNCTION public.business_upsert_coupon(uuid, text, text, coupon_type, numeric, uuid, numeric, integer, integer, timestamptz, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.business_upsert_coupon(uuid, text, text, coupon_type, numeric, uuid, numeric, integer, integer, timestamptz, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.business_delete_coupon(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.business_delete_coupon(uuid, uuid) TO authenticated;
