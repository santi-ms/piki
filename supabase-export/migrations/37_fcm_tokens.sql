-- Migration 37: FCM push tokens for Capacitor Android app
--
-- Each row is one device registration. A user may have multiple devices.
-- Tokens are upserted on app open; expired tokens are deleted by the server
-- when FCM returns registration-token-not-registered.

CREATE TABLE IF NOT EXISTS public.fcm_tokens (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token         text        NOT NULL,
  platform      text        NOT NULL DEFAULT 'android',
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fcm_tokens_token_key UNIQUE (token)
);

CREATE INDEX IF NOT EXISTS fcm_tokens_user_id_idx ON public.fcm_tokens(user_id);

ALTER TABLE public.fcm_tokens ENABLE ROW LEVEL SECURITY;

-- Users can read and manage their own tokens only.
CREATE POLICY "fcm_tokens: owner full access"
  ON public.fcm_tokens
  FOR ALL
  USING  (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Service-role (server) can do everything (no RLS restriction for service key).
