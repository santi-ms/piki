-- Cupón MARTESPIKI: $5000 de descuento, válido solo el martes 28/07/2026.
--
-- Ventana horaria en -03 (hora de Argentina) porque el cupón se comunica como
-- "válido hoy martes" y validate_coupon compara contra now(); si se escribiera
-- en UTC el cupón moriría a las 21:00 del martes.
--
-- min_order_amount 10000: el descuento es fixed_amount y validate_coupon
-- calcula LEAST(value, subtotal), así que sin mínimo un pedido de $5000 o menos
-- saldría gratis en mercadería. Con $10.000 de piso el descuento nunca pasa del
-- 50% del subtotal. El costo del cupón lo absorbe Piki (ver 61 y 84), no el
-- comercio, así que el mínimo es lo único que acota el regalo por pedido.
--
-- max_uses 20: tope total de la promo — hasta $100.000 de descuento en el día.
-- max_uses_per_user 1: un uso por cliente, igual que Piki2500.
--
-- DO UPDATE en vez de DO NOTHING para que re-aplicar la migración corrija una
-- fila preexistente con el mismo código en lugar de dejarla mal configurada.
-- uses_count no se toca: es el contador real de la promo.
INSERT INTO public.coupons (
  code,
  description,
  type,
  value,
  min_order_amount,
  max_uses,
  max_uses_per_user,
  valid_from,
  valid_until,
  is_active
)
VALUES (
  'MARTESPIKI',
  'Martes Piki — $5000 de descuento en pedidos desde $10.000',
  'fixed_amount',
  5000,
  10000,
  20,
  1,
  TIMESTAMPTZ '2026-07-28 00:00:00-03',
  TIMESTAMPTZ '2026-07-28 23:59:59.999-03',
  true
)
ON CONFLICT (code) DO UPDATE SET
  description       = EXCLUDED.description,
  type              = EXCLUDED.type,
  value             = EXCLUDED.value,
  min_order_amount  = EXCLUDED.min_order_amount,
  max_uses          = EXCLUDED.max_uses,
  max_uses_per_user = EXCLUDED.max_uses_per_user,
  valid_from        = EXCLUDED.valid_from,
  valid_until       = EXCLUDED.valid_until,
  is_active         = EXCLUDED.is_active;
