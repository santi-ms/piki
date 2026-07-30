-- 108: la comisión estándar pasa de 15% a 10%.
--
-- Decisión del 29/07/2026. Cuando a un comercio se le vence la bonificación de
-- los 3 meses, la comisión pasa a 10% y no a 15%. Los que ya están en 10% no
-- cambian nada: su tarifa bonificada y su estándar quedan iguales, así que para
-- ellos el vencimiento deja de tener cualquier efecto.
--
-- POR QUÉ SE BAJA LA ESTÁNDAR Y NO SE CORREN LAS FECHAS DE VENCIMIENTO.
-- effective_commission_rate() devuelve commission_rate_bonus mientras
-- commission_rate_bonus_until esté en el futuro, y commission_rate cuando ya
-- pasó. Con la estándar en 10, el vencimiento deja de ser un salto: cada
-- comercio aterriza en 10% solo, sin que nadie tenga que acordarse de renovar
-- nada. Correr las fechas habría tapado el problema tres meses y obligado a
-- volver a correrlas, con el mismo riesgo de olvidarse.
--
-- NO ES RETROACTIVO. Las comisiones ya cobradas viven en orders.commission_amount,
-- que create_order congela al crear el pedido llamando a
-- effective_commission_rate(). Se verificó que ni business_balances ni
-- rider_balances leen businesses.commission_rate: la primera no lo menciona y la
-- segunda usa orders.commission_amount. Cambiar la tarifa estándar no mueve un
-- peso de lo ya facturado.

update businesses
   set commission_rate = 10.00
 where commission_rate <> 10.00;

-- El default de la columna era 15.00. Sin esto, cada comercio nuevo volvía a
-- nacer con el salto al 15% escondido para dentro de tres meses, y en tres meses
-- el problema estaba de nuevo.
alter table businesses
  alter column commission_rate set default 10.00;

-- Nota para cuando se lea esto más adelante: con bonificada y estándar en 10,
-- la palabra "bonificada" quedó sin significado. El copy del panel del comercio
-- y de la página de captación sigue diciendo "10% bonificado los primeros 3
-- meses", lo que le sugiere al comercio que después sube. Si la intención es que
-- 10% sea el precio y punto, ese texto conviene simplificarlo — no se hace en
-- esta migración porque es una decisión de comunicación, no de datos.
