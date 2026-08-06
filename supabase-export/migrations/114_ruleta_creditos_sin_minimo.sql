-- Los créditos del domingo dejan de tener mínimo de compra.
--
-- Venían con $12.000 / $20.000 / $25.000 según el premio. La idea era no
-- pagar un crédito más caro que el margen del pedido donde se canjea, pero
-- estaban calculados sobre una comisión del 10% que hoy no cobra nadie: los
-- 17 comercios activos están en la tarifa bonificada del 8%, así que Piki se
-- queda con ~18% del subtotal (8% de comisión + 10% de cargo de servicio) y
-- no con el 20% que suponía esa cuenta. Con eso, el premio de $5.000 perdía
-- plata incluso respetando su mínimo de $25.000.
--
-- Se sacan en vez de recalcularlos porque los números reales los hacen
-- innecesarios: el subtotal promedio de los pedidos entregados es $16.005
-- (mediana $15.400) y sólo 4 de 19 quedaron por debajo de $10.000, que es el
-- punto de equilibrio del crédito promedio ($1.800 según los pesos). En
-- promedio el canje deja ~$1.080 a favor.
--
-- Y un premio con letra chica es peor promo que un premio más chico sin
-- condiciones: el mínimo no se ve al girar, aparece recién al querer usarlo,
-- que es el peor momento para enterarse.
--
-- Los premios y sus pesos no cambian. La rueda del viernes tampoco.

CREATE OR REPLACE FUNCTION public.wheel_prizes(p_kind wheel_kind)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT CASE p_kind
    WHEN 'viernes' THEN '[
      {"peso":35,"label":"10% de descuento","tipo":"percentage","valor":10,"tope":null,"minimo":null},
      {"peso":34,"label":"15% de descuento","tipo":"percentage","valor":15,"tope":2000,"minimo":null},
      {"peso":15,"label":"Envío gratis","tipo":"free_delivery","valor":0,"tope":null,"minimo":null},
      {"peso":15,"label":"20% de descuento","tipo":"percentage","valor":20,"tope":2000,"minimo":null},
      {"peso":1,"label":"50% de descuento","tipo":"percentage","valor":50,"tope":5000,"minimo":null}
    ]'::jsonb
    ELSE '[
      {"peso":50,"label":"$1.000 de crédito","tipo":"fixed_amount","valor":1000,"tope":null,"minimo":null},
      {"peso":30,"label":"$2.000 de crédito","tipo":"fixed_amount","valor":2000,"tope":null,"minimo":null},
      {"peso":15,"label":"$3.000 de crédito","tipo":"fixed_amount","valor":3000,"tope":null,"minimo":null},
      {"peso":5,"label":"$5.000 de crédito","tipo":"fixed_amount","valor":5000,"tope":null,"minimo":null}
    ]'::jsonb
  END;
$function$;
