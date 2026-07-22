-- SEVERO (plata): en pedidos con Mercado Pago de comercios con cuenta MP
-- propia (split), cuando el cupón de bienvenida supera lo que Piki cobra en el
-- pedido (comisión + cargo de servicio), MP no permite un marketplace_fee
-- negativo, así que el remanente del descuento lo terminaba absorbiendo el
-- comercio en silencio. La intención es que el cupón lo absorba Piki y el
-- comercio cobre completo, así que Piki tiene que reintegrarle esa diferencia
-- por afuera (igual que ya hace con los riders en el envío gratis / cupones en
-- efectivo).
--
-- business_coupon_reimbursement: monto que Piki le debe al comercio por ese
-- pedido = max(0, discount - comisión - cargo_servicio). Se calcula y guarda
-- server-side al crear la preferencia de pago (api/mp/preference), solo para
-- split (no para settles_via_platform, donde Piki cobra todo y ya liquida el
-- neto correcto, ni para efectivo, donde el comercio cobra completo del rider).
-- business_coupon_reimbursed_at: se sella cuando el admin marca que ya lo
-- transfirió (desde /admin-piki/liquidacion).
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS business_coupon_reimbursement numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS business_coupon_reimbursed_at timestamptz;
