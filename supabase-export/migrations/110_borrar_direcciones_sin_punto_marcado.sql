-- 110: borrar las direcciones que quedaron con el pin en el centro de la ciudad.
--
-- QUÉ PASÓ. Entre el 11/06 y el 22/07/2026, 30 direcciones se guardaron con la
-- ubicación exacta del centro de su ciudad: la persona escribió su calle, tocó
-- "usar mi ubicación", no pasó nada, y guardó igual. El pin quedó donde estaba.
--
-- Esas direcciones tienen la calle bien y el punto mal, que es el dato que
-- importa: es lo que ve el repartidor y lo que decide el costo del envío. A esa
-- gente se le cobraba el envío calculado desde la plaza.
--
-- POR QUÉ SE BORRAN EN VEZ DE ARREGLARSE. No hay forma de corregirlas: la app
-- sólo tiene agregar, borrar y marcar como predeterminada — no existe editar.
-- El cartel que ve el usuario le dice "eliminala y agregala de nuevo", así que
-- borrarlas es hacer por él lo único que podía hacer. La próxima vez que pida,
-- carga la dirección de nuevo y esta vez se guarda bien: el formulario ahora
-- bloquea guardar sin punto marcado, y el pedido de ubicación explica qué pasó
-- cuando falla (antes se apagaba el spinner y no decía nada, que es lo que
-- generó estas 30).
--
-- QUÉ NO SE TOCA. Las que se usaron en algún pedido: orders.delivery_address_id
-- las referencia con NO ACTION, así que la base directamente rechaza el borrado.
-- Son 3 y quedan con su cartel hasta que exista editar. El historial de pedidos
-- no se ve afectado en ningún caso: cada pedido guarda su propia copia de la
-- dirección en delivery_address_snapshot.
--
-- Se comparan contra el centro de la ciudad de la propia dirección y no contra
-- una constante, para que esto siga siendo correcto en El Dorado y en Paso de
-- los Libres.

delete from addresses a
where a.location is not null
  -- A menos de 60 metros del centro de alguna ciudad: nadie marca su casa ahí
  -- con esa precisión, es el pin por defecto sin mover.
  and exists (
    select 1 from cities c
    where ST_Distance(
            a.location,
            ST_SetSRID(ST_MakePoint(c.center_lng, c.center_lat), 4326)::geography
          ) < 60
  )
  -- Nunca se usó en un pedido. Las usadas las traba la clave foránea igual.
  and not exists (
    select 1 from orders o where o.delivery_address_id = a.id
  );
