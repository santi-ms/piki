-- El "precio anterior" de un producto en promo: se muestra tachado al lado del
-- precio real, con el porcentaje de descuento.
--
-- Es lo que un comercio de Oberá va a usar de verdad. El cliente no tiene que
-- enterarse de ningún código ni escribir nada: ve la milanesa a $8.000 con
-- $10.000 tachado al lado y un cartel de −20%.
--
-- No cambia NADA de la plata, y por eso es tan barato comparado con los
-- cupones. El precio que se cobra sigue siendo products.price: esto es sólo el
-- número tachado. Como el descuento ya está adentro del precio, el subtotal ya
-- viene más bajo, la comisión ya se calcula sobre él y el pago al comercio ya
-- sale bien. No toca create_order, ni la ruta de Mercado Pago, ni el reparto.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS compare_at_price numeric;

-- Tiene que ser MAYOR al precio real. Un "antes" más barato que el "ahora" no
-- es una promo, es un error de carga que le miente al cliente en la cara.
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_compare_at_price_mayor;
ALTER TABLE public.products ADD CONSTRAINT products_compare_at_price_mayor
  CHECK (compare_at_price IS NULL OR compare_at_price > price);

-- ── Se da de baja que el comercio cree cupones ───────────────────────────
-- Decisión del dueño el 24/08/2026: "lo de que el comercio cree cupones no me
-- parece". Lo que quería era esto de arriba, el precio tachado.
--
-- Las funciones de la migración 135 quedan en la base a propósito. Revertir la
-- cirugía sobre create_order y la ruta de pagos sería meter mano de nuevo en
-- el camino por el que pasa cada peso, para sacar código que está probado que
-- no se ejecuta nunca (discount_by_business es false en todos los pedidos y no
-- hay forma de crear un cupón con business_id). Más riesgo que beneficio.
--
-- Sin permiso de ejecución no las puede llamar nadie desde la app. La pantalla
-- que las usaba ya no existe.
REVOKE EXECUTE ON FUNCTION public.business_upsert_coupon(uuid, text, text, coupon_type, numeric, uuid, numeric, integer, integer, timestamptz, boolean) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.business_delete_coupon(uuid, uuid) FROM authenticated;
