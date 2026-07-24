// Utilidades para leer el snapshot de opciones elegidas que guarda
// order_items.selected_options (jsonb). Cada elemento tiene la forma
// { option_id, name, group, price_delta }. Sirve tanto en server como en
// client components (no importa nada de entorno).

export type OrderItemOption = {
  option_id: string;
  name: string;
  group: string;
  price_delta: number;
};

// Parseo tolerante: si viene null, no-array o con forma inesperada, devuelve [].
export function parseSelectedOptions(raw: unknown): OrderItemOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (o): o is OrderItemOption =>
      !!o && typeof o === "object" && "name" in o,
  );
}

// Etiqueta compacta para mostrar debajo del nombre del producto:
// "Grande, Doble queso". Vacío si no hay opciones.
export function optionsLabel(raw: unknown): string {
  return parseSelectedOptions(raw)
    .map((o) => o.name)
    .join(", ");
}
