-- 111: miniatura de 320px para las listas.
--
-- POR QUÉ. La lista del menú muestra cada foto en un cuadro de 96px —unos 288
-- reales en una pantalla de alta densidad— y descargaba la original de 1280 de
-- ancho. Cuatro veces más píxeles de los que se pueden mostrar ahí, que el
-- teléfono descarta al dibujar.
--
-- Medido sobre una foto real de PIZZA X METRO: la original pesa 166 KB y la
-- miniatura de 320px, 32 KB. Cinco veces menos. Abrir el menú de ese comercio
-- (38 fotos) pasaría de 4,3 MB a menos de 1 MB.
--
-- Esto importa porque el egress cacheado del plan free se pasó: 362 MB en un
-- día, y la cuenta cierra con "cada persona abre dos o tres menús". No hay un
-- abuso ni un bug: es el peso de cada vistazo.
--
-- La original NO se toca: se sigue usando donde la foto se ve grande. Null
-- significa que todavía no se generó, y ahí la lista cae en la original y se ve
-- igual que siempre — así que esto se puede ir llenando de a poco.

alter table products add column if not exists image_thumb_url text;

comment on column products.image_thumb_url is
  'Miniatura de 320px de image_url, para las listas. La lista del menú muestra la foto en un cuadro de 96px (288 reales en pantalla de alta densidad) y descargaba la original de 1280: cuatro veces más ancho del que se puede mostrar. La original se sigue usando donde la foto se ve grande. Null = todavía sin generar, y ahí se usa la original.';
