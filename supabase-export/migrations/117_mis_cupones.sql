-- Los cupones usables del usuario que consulta.
--
-- La rueda guardaba el cupón en `coupons` y lo mostraba una sola vez, en la
-- pantalla siguiente al giro. Después no había forma de volver a verlo: no
-- existe pantalla de cupones y el checkout pide tipear el código a mano. El
-- viernes 7/8 eso dio 28 giros y 0 canjes: no es que no lo quisieran usar, es
-- que para usarlo había que haber memorizado ocho caracteres al azar.
--
-- `coupons` no tiene dueño: el vínculo con la persona vive en wheel_spins,
-- que es por donde entra esta consulta.
--
-- SECURITY DEFINER porque `coupons` no es legible por el usuario final — si lo
-- fuera, cualquiera podría listar los códigos de todos.
CREATE OR REPLACE FUNCTION public.my_coupons()
RETURNS TABLE(
  code text,
  description text,
  type coupon_type,
  value numeric,
  min_order_amount numeric,
  max_discount numeric,
  valid_until timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT c.code, c.description, c.type, c.value,
         c.min_order_amount, c.max_discount, c.valid_until
  FROM wheel_spins w
  JOIN coupons c ON c.id = w.coupon_id
  WHERE w.user_id = auth.uid()
    AND c.is_active
    AND (c.valid_from  IS NULL OR now() >= c.valid_from)
    AND (c.valid_until IS NULL OR now() <= c.valid_until)
    AND (c.max_uses IS NULL OR c.uses_count < c.max_uses)
    -- Mismos criterios que validate_coupon, para no ofrecer algo que después
    -- el checkout va a rechazar.
    AND (
      c.max_uses_per_user IS NULL
      OR (
        SELECT count(*) FROM coupon_usages u
        WHERE u.coupon_id = c.id AND u.user_id = auth.uid()
      ) < c.max_uses_per_user
    )
  ORDER BY c.valid_until NULLS LAST, c.created_at DESC;
$function$;

REVOKE ALL ON FUNCTION public.my_coupons() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_coupons() TO authenticated;
