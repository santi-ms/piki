-- Cuánta deuda del comercio se puede recuperar en el próximo pedido MP.
--
-- business_balances.balance ya descuenta lo recuperado, pero sólo cuenta los
-- pedidos con payment_status='paid'. Eso deja un hueco: si un cliente arranca
-- dos checkouts del mismo comercio antes de pagar ninguno, las dos preferencias
-- ven la misma deuda entera y la reservan las dos. Si después se pagan ambas,
-- Piki cobra la deuda dos veces.
--
-- Esta función descuenta también lo ya reservado en preferencias todavía sin
-- pagar. La reserva se libera sola: los pedidos en pending_payment que nunca
-- se pagan los cancela cancel_stale_pending_orders (cron), y al salir de
-- pending_payment dejan de contar acá.
--
-- No se recupera nada de los comercios settles_via_platform: no hay
-- marketplace_fee que inflar porque Piki ya cobra el 100% y les liquida por
-- afuera. En esos casos la deuda se descuenta de la liquidación manual.
CREATE OR REPLACE FUNCTION public.business_recoverable_debt(p_business_id uuid)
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

  SELECT COALESCE(SUM(commission_debt_recovered), 0) INTO v_reserved
  FROM orders
  WHERE business_id = p_business_id
    AND payment_method = 'mercadopago'
    AND payment_status = 'pending'
    AND status = 'pending_payment'
    AND commission_debt_recovered > 0;

  RETURN GREATEST(0, COALESCE(v_balance, 0) - COALESCE(v_reserved, 0));
END $$;

GRANT EXECUTE ON FUNCTION public.business_recoverable_debt(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.business_recoverable_debt(uuid) FROM anon;
