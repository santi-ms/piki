-- Guardar el teléfono de contacto EN el pedido (snapshot al momento del
-- checkout), en vez de depender solo de profiles.phone (dato mutable que puede
-- estar vacío o cambiar). Mismo criterio que delivery_address_snapshot. Lo
-- llena checkoutAction con el admin client justo después de crear el pedido.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_phone text;
