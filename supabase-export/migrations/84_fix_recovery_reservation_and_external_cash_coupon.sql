-- Dos bugs del modelo nuevo, encontrados auditando.
--
-- 1) business_recoverable_debt contaba como "reservado" al propio pedido que
--    se está preparando. Si el cliente reintentaba el pago, la segunda
--    preferencia veía reservada su propia reserva y devolvía 0, sobrescribía
--    el pedido con recupero 0, y al pagar no se recuperaba nada. No se pierde
--    plata (la deuda queda para el próximo pedido) pero el recupero dejaba de
--    funcionar cada vez que alguien reintentaba — que pasa seguido, porque MP
--    vuelve con ?pago=error y el cliente reintenta desde el carrito.
--
-- 2) En un pedido en efectivo entregado por el repartidor del comercio, el
--    cupón se lo comía el comercio. Con subtotal $10.000, comisión $1.000 y
--    cupón $2.500: el cliente paga $10.100, el comercio cobra todo y debe
--    $1.000, le quedan $9.100 — de los cuales $2.600 son envío y cargo. Por la
--    mercadería le quedaban $6.500 en vez de $9.000.
--
--    En el flujo normal esto no pasa: ahí el que queda corto es el rider y
--    Piki le reintegra el descuento (ver liquidación). Pero con repartidor
--    propio no hay rider a quien reintegrarle, y business_coupon_reimbursement
--    sólo existe en el split de Mercado Pago. Caía en un pozo, contra la
--    política de que el cupón lo absorbe Piki y no el comercio.
--
--    Se arregla neteándolo contra la deuda: el comercio debe la comisión menos
--    el descuento que puso de su bolsillo. Si el cupón supera la comisión el
--    saldo queda negativo, que es correcto — ahí Piki le debe a él, y ese
--    crédito se consume solo contra las comisiones de sus próximos pedidos en
--    efectivo. No hace falta ninguna transferencia manual.

DROP FUNCTION IF EXISTS public.business_recoverable_debt(uuid);

CREATE OR REPLACE FUNCTION public.business_recoverable_debt(
  p_business_id uuid,
  p_exclude_order_id uuid DEFAULT NULL
)
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_balance numeric;
  v_reserved numeric;
  v_settles_via_platform boolean;
BEGIN
  SELECT settles_via_platform INTO v_settles_via_platform
  FROM businesses WHERE id = p_business_id;
  IF COALESCE(v_settles_via_platform, false) THEN
    RETURN 0;
  END IF;

  SELECT balance INTO v_balance
  FROM business_balances WHERE business_id = p_business_id;

  -- El pedido que se está preparando ahora no cuenta como reserva ajena: si
  -- no se excluye, un reintento de pago del mismo pedido se ve a sí mismo.
  SELECT COALESCE(SUM(commission_debt_recovered), 0) INTO v_reserved
  FROM orders
  WHERE business_id = p_business_id
    AND payment_method = 'mercadopago'
    AND payment_status = 'pending'
    AND status = 'pending_payment'
    AND commission_debt_recovered > 0
    AND (p_exclude_order_id IS NULL OR id <> p_exclude_order_id);

  RETURN GREATEST(0, COALESCE(v_balance, 0) - COALESCE(v_reserved, 0));
END $$;

GRANT EXECUTE ON FUNCTION public.business_recoverable_debt(uuid, uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.business_recoverable_debt(uuid, uuid) FROM anon;

-- El descuento del cupón en pedidos que entregó el comercio con su propio
-- repartidor se netea contra lo que debe. Sólo para external_delivery_by =
-- 'business': las entregas que terceriza Piki tienen su propio circuito
-- manual (external_delivery_cost) y no se tocan acá.
CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
SELECT
  b.id AS business_id,
  b.name AS business_name,
  b.slug,
  COALESCE((
    SELECT SUM(
      CASE
        WHEN o.external_delivery AND o.external_delivery_by = 'business'
        THEN o.commission_amount - COALESCE(o.discount, 0)
        ELSE o.commission_amount
      END
    )
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.status = 'delivered'
      AND o.payment_method = 'cash'
      AND o.commission_debtor = 'business'
  ), 0) AS commission_owed,
  COALESCE((
    SELECT SUM(o.commission_debt_recovered)
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.payment_method = 'mercadopago'
      AND o.payment_status = 'paid'
  ), 0) AS recovered_via_mp,
  COALESCE((
    SELECT SUM(d.amount) FROM public.business_deposits d WHERE d.business_id = b.id
  ), 0) AS deposited,
  COALESCE((
    SELECT SUM(
      CASE
        WHEN o.external_delivery AND o.external_delivery_by = 'business'
        THEN o.commission_amount - COALESCE(o.discount, 0)
        ELSE o.commission_amount
      END
    )
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.status = 'delivered'
      AND o.payment_method = 'cash'
      AND o.commission_debtor = 'business'
  ), 0)
  - COALESCE((
    SELECT SUM(o.commission_debt_recovered)
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.payment_method = 'mercadopago'
      AND o.payment_status = 'paid'
  ), 0)
  - COALESCE((
    SELECT SUM(d.amount) FROM public.business_deposits d WHERE d.business_id = b.id
  ), 0) AS balance
FROM public.businesses b;

GRANT SELECT ON public.business_balances TO authenticated;
