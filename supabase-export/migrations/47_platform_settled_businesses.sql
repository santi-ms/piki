-- Excepción puntual para comercios sin cuenta de Mercado Pago propia: Piki
-- cobra el pedido en su propia cuenta MP (sin split de marketplace) y
-- liquida el resto al comercio por afuera del sistema. Es opt-in por
-- comercio, marcado a mano por Piki — nunca un fallback automático para
-- cualquiera que no haya conectado su cuenta, porque desincentivaría que
-- los comercios conecten la propia y convertiría a Piki en intermediario
-- de plata de todos por default.

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS settles_via_platform boolean NOT NULL DEFAULT false;
