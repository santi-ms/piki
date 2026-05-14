-- Pre-launch gate. New customers default to early_access=false and see the
-- "Próximamente" screen instead of /inicio. Owners/riders/admins always
-- bypass (they need their panels). Flip a profile's early_access manually
-- to whitelist someone for the soft launch.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS early_access boolean NOT NULL DEFAULT false;
