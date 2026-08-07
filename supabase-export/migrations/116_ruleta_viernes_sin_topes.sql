-- La rueda de los viernes deja de tener topes de descuento.
--
-- Venían con $2.000 en el 15% y el 20%, y $5.000 en el 50%. El problema es
-- que con el ticket promedio de $16.005 los dos primeros chocaban contra el
-- mismo tope y pagaban exactamente lo mismo: dos premios distintos en la
-- rueda que le daban la misma plata a la persona. Y el 10%, que no tenía
-- tope, terminaba pagando más que el 20% en cualquier pedido de más de
-- $20.000 — el premio "peor" rendía más que el "mejor".
--
-- Sin topes la rueda vuelve a estar ordenada: cada premio paga más que el
-- anterior, siempre.
--
-- Lo que cuesta, sobre el subtotal promedio: el 15% pasa de $2.000 a $2.401
-- y el 20% de $2.000 a $3.201. Ponderado por sus pesos son unos $316 más por
-- giro, que es el precio de que la rueda se entienda.
--
-- El 50% es el que queda expuesto: sin tope, y con Piki quedándose ~18% del
-- subtotal (8% de comisión + 10% de cargo de servicio), cualquier pedido
-- grande da pérdida. En uno de $50.000 son $25.000 de descuento contra
-- ~$9.000 de ingreso. Pesa 1 sobre 100 y la decisión es deliberada, pero si
-- aparece un pedido muy grande el golpe se siente y conviene revisarlo.
--
-- Los pesos no cambian. La rueda de créditos tampoco.

CREATE OR REPLACE FUNCTION public.wheel_prizes(p_kind wheel_kind)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT CASE p_kind
    WHEN 'viernes' THEN '[
      {"peso":35,"label":"10% de descuento","tipo":"percentage","valor":10,"tope":null,"minimo":null},
      {"peso":34,"label":"15% de descuento","tipo":"percentage","valor":15,"tope":null,"minimo":null},
      {"peso":15,"label":"Envío gratis","tipo":"free_delivery","valor":0,"tope":null,"minimo":null},
      {"peso":15,"label":"20% de descuento","tipo":"percentage","valor":20,"tope":null,"minimo":null},
      {"peso":1,"label":"50% de descuento","tipo":"percentage","valor":50,"tope":null,"minimo":null}
    ]'::jsonb
    ELSE '[
      {"peso":50,"label":"$1.000 de crédito","tipo":"fixed_amount","valor":1000,"tope":null,"minimo":null},
      {"peso":30,"label":"$2.000 de crédito","tipo":"fixed_amount","valor":2000,"tope":null,"minimo":null},
      {"peso":15,"label":"$3.000 de crédito","tipo":"fixed_amount","valor":3000,"tope":null,"minimo":null},
      {"peso":5,"label":"$5.000 de crédito","tipo":"fixed_amount","valor":5000,"tope":null,"minimo":null}
    ]'::jsonb
  END;
$function$;
