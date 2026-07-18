-- Cupón de bienvenida: $2500 de descuento en el primer pedido de cada
-- usuario nuevo. Un uso por usuario (max_uses_per_user), sin tope total de
-- usos (max_uses NULL) porque es para todo el que se registre.
INSERT INTO public.coupons (code, description, type, value, min_order_amount, max_uses, max_uses_per_user, is_active)
VALUES (
  'BIENVENIDA2500',
  'Bienvenida — $2500 de descuento en tu primer pedido',
  'fixed_amount',
  2500,
  0,
  NULL,
  1,
  true
)
ON CONFLICT (code) DO NOTHING;
