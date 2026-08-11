-- Cargar la promo de comisión en una ciudad YA lanzada ahora sí la hace correr.
--
-- La 119 sólo estampaba la fecha de fin al pasar de "próximamente" a lanzada.
-- Si la ciudad ya estaba abierta y recién ahí se le cargaba la promo, la fecha
-- quedaba en NULL para siempre: la promo figuraba configurada en el panel y no
-- se le aplicaba a nadie. El panel lo avisaba en rojo, pero dependía de que
-- alguien leyera el cartel.
--
-- Ahora la condición no mira de dónde viene la ciudad sino en qué estado queda:
-- lanzada + con promo cargada + sin fecha de fin = la promo tiene que arrancar.
-- Eso cubre los dos caminos, el de lanzar una ciudad ya configurada y el de
-- configurar una ciudad ya lanzada.
--
-- Una promo EN CURSO sigue sin reiniciarse, porque ahí la fecha de fin no es
-- NULL. Para volver a correrla hay que borrarla a mano, y entonces arranca de
-- nuevo en ese momento — que es lo único que puede querer decir borrarla.

CREATE OR REPLACE FUNCTION public.stamp_launch_commission()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF NOT NEW.is_pre_launch
     AND NEW.launch_commission_rate IS NOT NULL
     AND NEW.launch_commission_until IS NULL THEN
    NEW.launch_commission_until := now() + make_interval(days => NEW.launch_commission_days);
  END IF;
  RETURN NEW;
END $fn$;
