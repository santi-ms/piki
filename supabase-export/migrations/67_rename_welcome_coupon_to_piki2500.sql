-- Renombra el cupón de bienvenida de BIENVENIDA2500 a Piki2500. validate_coupon
-- compara sin mayúsculas y el código se muestra tal cual se guarda, así que
-- guardamos "Piki2500". Las constantes WELCOME_COUPON_CODE del front
-- (queries.ts, checkout-form.tsx) se actualizan en el mismo commit. Los usos
-- previos referencian el coupon_id, no el código, así que no se ven afectados.
UPDATE public.coupons SET code = 'Piki2500' WHERE code = 'BIENVENIDA2500';
