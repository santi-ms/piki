-- Botón "Eliminar cuenta" in-app (perfil/page.tsx): Google Play exige una vía
-- de solicitud de borrado accesible dentro de la app para cualquier app con
-- cuentas de usuario. No implementamos el borrado inmediato/automático (hay
-- pedidos, facturación y liquidaciones de por medio) — se registra la fecha
-- de la solicitud para que soporte la procese, y evita que el usuario dispare
-- la solicitud más de una vez. profiles_update_own ya permite que el propio
-- usuario escriba esta columna (solo profiles.role está bloqueado por el
-- trigger profiles_block_role_self_update).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz;
