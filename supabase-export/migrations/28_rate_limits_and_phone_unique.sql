-- Sprint 5 — Seguridad
-- T5.1 Rate limiting genérico para login/signup/forgot password
-- T5.3 Teléfono único por profile (anti-cuentas fantasma)

CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  count int NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_window
  ON public.rate_limits(window_start);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rate_limits_admin_all ON public.rate_limits;
CREATE POLICY rate_limits_admin_all ON public.rate_limits
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Atomic check-and-increment para el rate limit. Devuelve true si la
-- request se permite; false si está rate-limited en esta ventana.
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key text,
  p_max int,
  p_window_seconds int
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row rate_limits;
  v_window_start timestamptz := now() - make_interval(secs => p_window_seconds);
BEGIN
  IF random() < 0.01 THEN
    DELETE FROM rate_limits WHERE window_start < v_window_start;
  END IF;

  SELECT * INTO v_row FROM rate_limits WHERE key = p_key FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO rate_limits (key, count, window_start)
    VALUES (p_key, 1, now());
    RETURN true;
  END IF;

  IF v_row.window_start < v_window_start THEN
    UPDATE rate_limits
    SET count = 1, window_start = now()
    WHERE key = p_key;
    RETURN true;
  END IF;

  IF v_row.count >= p_max THEN
    RETURN false;
  END IF;

  UPDATE rate_limits SET count = count + 1 WHERE key = p_key;
  RETURN true;
END $$;

GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, int, int)
  TO authenticated, anon;

-- T5.3
CREATE UNIQUE INDEX IF NOT EXISTS profiles_phone_unique
  ON public.profiles (phone)
  WHERE phone IS NOT NULL;
