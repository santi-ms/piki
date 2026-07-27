-- Cancelar y REEMBOLSAR los pedidos pagos que el comercio nunca aceptó.
--
-- `cancel_stale_pending_orders()` (migración 60) excluía a propósito los
-- pedidos con `payment_status = 'paid'`: Postgres no puede llamar a la API de
-- Mercado Pago, así que cancelarlos habría significado quedarse con la plata
-- del cliente. La excusa era que quedaban "visibles en /admin-piki para
-- seguimiento manual" — seguimiento que nunca se construyó. Resultado real:
-- un pedido pago que el comercio ignora se queda en `pending_business` para
-- siempre, con la plata adentro.
--
-- Tampoco puede mandar push, así que cuando SÍ cancelaba (los no pagos) el
-- cliente no se enteraba hasta volver a abrir la app.
--
-- La lógica se muda a Node (`/api/cron/stale-orders`), que tiene MP y push.
-- pg_cron sigue siendo el reloj, pero ahora golpea ese endpoint vía pg_net en
-- vez de tocar la tabla él mismo.

-- pg_net: HTTP asincrónico desde Postgres. Es la única pieza que faltaba para
-- que el cron pueda alcanzar la app.
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Un pedido trabado se avisa una sola vez, no una vez por minuto.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS stale_alerted_at timestamptz;

COMMENT ON COLUMN public.orders.stale_alerted_at IS
  'Cuándo se avisó a Piki que este pedido dejó de moverse. Sirve de marca de "ya alertado" para que el barrido no repita el aviso cada minuto.';

-- Secreto compartido entre el cron y el endpoint. Vive acá y no en una env
-- var de Vercel para que las dos puntas lo lean del mismo lugar: rotarlo es
-- un UPDATE, no un redeploy. RLS prendida sin una sola policy = nadie lo lee
-- salvo `service_role`, que la saltea por definición.
CREATE TABLE IF NOT EXISTS public.piki_cron_config (
  key   text PRIMARY KEY,
  value text NOT NULL
);

ALTER TABLE public.piki_cron_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.piki_cron_config FROM anon, authenticated;

INSERT INTO public.piki_cron_config (key, value)
VALUES (
  'stale_orders_secret',
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
)
ON CONFLICT (key) DO NOTHING;

-- Disparador del barrido. SECURITY DEFINER porque tiene que leer el secreto,
-- y `net.http_post` es asincrónico: encola el request y vuelve enseguida, así
-- que el job de cron nunca queda esperando a que la app termine.
CREATE OR REPLACE FUNCTION public.trigger_stale_orders_sweep()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, net
AS $$
DECLARE
  v_secret text;
  v_url    text;
BEGIN
  SELECT value INTO v_secret
  FROM public.piki_cron_config WHERE key = 'stale_orders_secret';
  IF v_secret IS NULL THEN
    RAISE WARNING 'trigger_stale_orders_sweep: falta stale_orders_secret';
    RETURN NULL;
  END IF;

  SELECT COALESCE(value, 'https://piki.ar') INTO v_url
  FROM public.piki_cron_config WHERE key = 'app_url';
  v_url := COALESCE(v_url, 'https://piki.ar');

  RETURN net.http_post(
    url     := v_url || '/api/cron/stale-orders',
    body    := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 30000
  );
END;
$$;

REVOKE ALL ON FUNCTION public.trigger_stale_orders_sweep() FROM public, anon, authenticated;

SELECT cron.schedule(
  'piki-sweep-stale-orders',
  '* * * * *',
  $$SELECT public.trigger_stale_orders_sweep();$$
);
