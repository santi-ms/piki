-- El interruptor del "pedido sin cuenta", APAGADO.
--
-- Existe porque el código del checkout de invitado se despliega antes de que la
-- función pueda funcionar: hace falta prender "Anonymous sign-ins" en el panel
-- de Supabase, y eso es configuración de la cuenta, no del repo.
--
-- Sin este flag, el deploy dejaría a cualquiera sin sesión entrando a un
-- checkout que falla recién al final, cuando toca Confirmar. Eso es PEOR que lo
-- de hoy, que al menos lo manda a iniciar sesión de entrada.
--
-- Con el flag en false, un usuario sin sesión sigue yendo a /iniciar-sesion.
-- Verificado el 25/08/2026 comparando la respuesta de /checkout sin sesión
-- contra la de piki.ar con el código viejo: idénticas.
--
-- Se prende recién cuando estén las tres cosas:
--   1. Anonymous sign-ins habilitado en el panel de Supabase
--   2. CAPTCHA (Turnstile/hCaptcha) activo en ese endpoint — la propia doc de
--      Supabase lo recomienda para anonymous sign-ins
--   3. El rate limit de altas anónimas bajado de las 30/hora por IP que vienen
--      por defecto
--
-- OJO al prenderlo: lo lee getGuestCheckoutEnabled() con unstable_cache y 300
-- segundos de revalidación, así que tarda hasta 5 minutos en tomar efecto.
--
-- Los candados de la base (efectivo, cupones y ruleta bloqueados para anónimos)
-- ya están puestos desde la migración 138 y NO dependen de este flag: valen
-- siempre.
INSERT INTO public.platform_settings (key, value)
VALUES ('guest_checkout_enabled', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;
