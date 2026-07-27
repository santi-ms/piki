-- El fallback de la comisión bonificada seguía en 8%.
--
-- effective_commission_rate resolvía COALESCE(commission_rate_bonus, 8.00),
-- un número que quedó de cuando la bonificación era del 8%. Hoy la que se
-- publica —landing de comercios y Términos— es del 10%, y el default de la
-- columna también es 10.00.
--
-- Con los datos actuales ese camino no se toca: los 15 comercios activos
-- tienen la columna cargada (en 8%, que es el trato que se les hizo, y así
-- queda). Pero si alguna vez la columna queda en NULL, el comercio cobraría
-- una bonificación del 8% que no le prometimos a nadie, y que además
-- contradice lo que firmó en los Términos.
--
-- El fallback pasa a 10.00 para que coincida con lo publicado. No se usa
-- commission_rate como fallback a propósito: que commission_rate_bonus_until
-- esté seteado significa que Piki le otorgó la bonificación, así que caer en
-- la tarifa estándar sería cobrarle de más por un dato faltante nuestro.
CREATE OR REPLACE FUNCTION public.effective_commission_rate(p_business businesses)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN p_business.commission_rate_bonus_until IS NOT NULL
         AND p_business.commission_rate_bonus_until > now()
      THEN COALESCE(p_business.commission_rate_bonus, 10.00)
    ELSE p_business.commission_rate
  END;
$function$;
