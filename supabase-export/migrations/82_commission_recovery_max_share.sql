-- Tope de recupero por pedido, para que el comercio nunca cobre $0.
--
-- El recupero venía limitado sólo por el margen del pedido (subtotal −
-- comisión). Con ese tope, el marketplace_fee máximo da exactamente el monto
-- de la transacción:
--
--   monto de la transacción = subtotal + cargo − descuento
--   fee máximo = (comisión + cargo − descuento) + (subtotal − comisión)
--              =  subtotal + cargo − descuento
--
-- O sea que el comercio podía quedar en cero exacto, no cerca de cero. Y no
-- es un caso exótico: un pedido grande en efectivo ($150.000 → $15.000 de
-- comisión) seguido de un pedido MP normal ($12.000, payout $10.800) ya lo
-- dispara.
--
-- Ahí pasan tres cosas malas, todas dependientes de cómo se comporta Mercado
-- Pago en el límite: puede rechazar la preferencia (y entonces el cliente no
-- puede pagar), la comisión propia de MP no tiene de dónde descontarse
-- (el collector es el comercio), y el reembolso queda en duda si MP no
-- revierte también el marketplace_fee.
--
-- El tope sale gratis: en régimen normal la deuda es ~10-15% del subtotal y
-- el payout es ~90%, así que un recupero típico usa el 12% del margen. El
-- tope sólo actúa en el caso patológico, que es justo donde se lo quiere.
INSERT INTO public.platform_settings (key, value, description) VALUES
  ('commission_recovery_max_share', '0.9'::jsonb,
   'Porcion maxima del payout de un pedido MP que puede irse en recupero de deuda (0.9 = 90%). Existe para que el comercio nunca cobre 0 en un pedido: dejar al collector en cero puede hacer que Mercado Pago rechace la preferencia y el cliente no pueda pagar. Se aplica con tope duro de 0.95 aunque se configure mas alto.')
ON CONFLICT (key) DO NOTHING;
