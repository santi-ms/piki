-- La ventana en la que un pedido programado entra al pool de riders baja de
-- 2 horas a 30 minutos.
--
-- El motivo no es que los riders lo tomaran tarde sino demasiado temprano: un
-- pedido para las 21:00 aparecía disponible a las 19:00, un rider lo agarraba,
-- iba al local y todavía no habían empezado a cocinar. Media hora lo deja
-- llegando mientras se termina de preparar.
--
-- Tiene que coincidir con VENTANA_PROGRAMADO_MIN en src/lib/orders/scheduled.ts,
-- que es de donde salen la lista del rider y el barrido de pedidos trabados. Si
-- se cambia uno solo, la lista le muestra al rider un pedido que después el
-- servidor le rechaza al tocarlo.
--
-- Se hace por reemplazo de texto sobre la definición vigente en vez de reescribir
-- la función entera: así no se pisa ningún cambio posterior a la migración 78,
-- y si el texto esperado no está, aborta en vez de dejar las dos ventanas
-- desincronizadas en silencio.

DO $$
DECLARE
  v_def   text;
  v_nueva text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'rider_claim_order';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'No existe public.rider_claim_order: nada que migrar.';
  END IF;

  IF position('INTERVAL ''2 hours''' IN v_def) = 0 THEN
    IF position('INTERVAL ''30 minutes''' IN v_def) > 0 THEN
      RAISE NOTICE 'rider_claim_order ya usa 30 minutos; no se toca.';
      RETURN;
    END IF;
    RAISE EXCEPTION
      'rider_claim_order no contiene "INTERVAL ''2 hours''". Cambió desde la migración 78: revisar a mano antes de seguir.';
  END IF;

  v_nueva := replace(v_def, 'INTERVAL ''2 hours''', 'INTERVAL ''30 minutes''');
  EXECUTE v_nueva;

  RAISE NOTICE 'rider_claim_order: ventana de programados 2 horas -> 30 minutos.';
END $$;

-- Verificación: la función tiene que quedar con la ventana nueva y sin rastro
-- de la vieja.
DO $$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'rider_claim_order';

  IF position('INTERVAL ''30 minutes''' IN v_def) = 0
     OR position('INTERVAL ''2 hours''' IN v_def) > 0 THEN
    RAISE EXCEPTION 'La ventana no quedó en 30 minutos.';
  END IF;
END $$;
