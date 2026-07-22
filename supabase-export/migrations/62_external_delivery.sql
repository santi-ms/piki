-- Feature: marcar pedidos entregados por un servicio de reparto externo
-- (rider tercerizado). Cuando hay pocos riders en la app, el admin contacta
-- un servicio externo para repartir; necesita poder marcar esos pedidos en su
-- panel (admin-piki) para diferenciarlos y llevar la cuenta de lo que le paga
-- al servicio.
--   external_delivery: si el pedido se repartió con un servicio externo.
--   external_delivery_note: detalle libre (qué servicio, quién, etc.).
--   external_delivery_cost: lo que Piki le pagó al servicio externo (opcional,
--     para reportes).
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS external_delivery boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS external_delivery_note text,
  ADD COLUMN IF NOT EXISTS external_delivery_cost numeric(10,2);
