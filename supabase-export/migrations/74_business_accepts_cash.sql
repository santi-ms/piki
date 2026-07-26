-- Métodos de pago por comercio.
--
-- Todos los comercios aceptan Mercado Pago (obligatorio). Opcionalmente
-- aceptan también efectivo. No existe "solo efectivo": un comercio sin MP
-- conectado sigue sin poder recibir pedidos ("Próximamente"), como hasta ahora.
--
-- accepts_cash = true  -> acepta MP + efectivo (default, sin etiqueta).
-- accepts_cash = false -> solo MP (etiqueta roja "Solo Mercado Pago" en el home).

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS accepts_cash boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.businesses.accepts_cash IS
  'Si el comercio acepta pago en efectivo además de Mercado Pago. false = solo Mercado Pago. MP siempre está aceptado.';

-- Guard server-side (defensa en profundidad): impide crear un pedido en
-- efectivo para un comercio que no lo acepta, por más que el request se
-- fuerce salteando la UI del checkout. Aislado en un trigger para no tocar
-- la función create_order (camino crítico).
CREATE OR REPLACE FUNCTION public.enforce_business_accepts_cash()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.payment_method = 'cash'
     AND NOT COALESCE(
       (SELECT accepts_cash FROM businesses WHERE id = NEW.business_id),
       true
     )
  THEN
    RAISE EXCEPTION 'Este comercio no acepta pagos en efectivo.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_accepts_cash ON public.orders;
CREATE TRIGGER trg_enforce_accepts_cash
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_business_accepts_cash();
