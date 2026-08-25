-- Seguir un pedido sin depender de la cookie de sesión.
--
-- El problema: un invitado que borra los datos del navegador, entra de
-- incógnito, o —el caso más probable— vuelve de Mercado Pago en el navegador
-- del sistema en vez de adentro de la app, se queda sin sesión. El pedido
-- existe, está pago, y no lo puede ver: la policy de orders es
-- customer_id = auth.uid() y no hay otra puerta. Un registrado inicia sesión y
-- listo; un invitado no tiene con qué.
--
-- La solución es la de siempre para esto: un token largo en el link. 122 bits
-- de azar, imposible de adivinar. Vive en el pedido y no se deriva de nada, así
-- que no hace falta ningún secreto nuevo en el entorno de Vercel.
--
-- Es de SÓLO LECTURA a propósito. Con el token se mira el estado; cancelar y
-- chatear siguen necesitando sesión. Un link que se comparte por WhatsApp sin
-- querer no puede hacer nada más que mostrar lo que la persona ya sabe de su
-- propio pedido.
--
-- La columna se le pone a TODOS los pedidos, no sólo a los de invitado: un
-- default es más simple que un caso especial, y no cuesta nada. Los links con
-- token se arman sólo para invitados (ver src/app/api/mp/preference/route.ts).
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS guest_token uuid NOT NULL DEFAULT gen_random_uuid();

-- No entra en guard_orders_financial_columns a propósito: no es plata, y si
-- algún día hay que rotar un token filtrado se hace con un UPDATE normal.

CREATE OR REPLACE FUNCTION public.seguir_pedido(p_order uuid, p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_o orders%ROWTYPE;
  v_negocio text;
  v_items jsonb;
BEGIN
  IF p_order IS NULL OR p_token IS NULL THEN
    RETURN jsonb_build_object('ok', false);
  END IF;

  SELECT * INTO v_o FROM orders WHERE id = p_order AND guest_token = p_token;
  IF NOT FOUND THEN
    -- Mismo resultado para "no existe" y "token equivocado": no se le confirma
    -- a nadie que un id de pedido sea real.
    RETURN jsonb_build_object('ok', false);
  END IF;

  SELECT name INTO v_negocio FROM businesses WHERE id = v_o.business_id;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'nombre', oi.product_name,
           'cantidad', oi.quantity
         ) ORDER BY oi.created_at), '[]'::jsonb)
    INTO v_items
  FROM order_items oi WHERE oi.order_id = v_o.id;

  -- Se devuelve lo justo para una pantalla de seguimiento. Nada de dirección,
  -- teléfono ni datos del repartidor: el que abre el link ya sabe adónde pidió,
  -- y si el link se filtra no queremos que entregue nada más.
  RETURN jsonb_build_object(
    'ok', true,
    'order_number', v_o.order_number,
    'status', v_o.status,
    'payment_status', v_o.payment_status,
    'total', v_o.total,
    'created_at', v_o.created_at,
    'delivered_at', v_o.delivered_at,
    'cancelled_at', v_o.cancelled_at,
    'is_scheduled', v_o.is_scheduled,
    'scheduled_for', v_o.scheduled_for,
    'rejection_reason', v_o.rejection_reason,
    'business_name', v_negocio,
    'items', v_items
  );
END;
$function$;

-- La llama gente sin sesión: tiene que estar abierta a anon. La protege el
-- token, no el rol.
REVOKE ALL ON FUNCTION public.seguir_pedido(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seguir_pedido(uuid, uuid) TO anon, authenticated, service_role;

-- Probado el 25/08/2026 contra un pedido entregado real, sin sesión: con el
-- token bueno devuelve el pedido; con uno falso y sin token devuelve ok:false,
-- sin distinguir entre "no existe" y "token equivocado".
