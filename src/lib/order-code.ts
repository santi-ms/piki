// Código público de un pedido, para mostrar en vez de order_number.
//
// order_number sale de una secuencia de Postgres: es correlativo y avanza
// aunque el pedido se cancele. Mostrárselo al cliente y al comercio deja leer
// cuántos pedidos lleva Piki y a qué ritmo crece — basta con hacer dos pedidos
// y restar. Este código no tiene orden ni permite inferir volumen.
//
// Se deriva del id del pedido (un UUID v4, o sea aleatorio), así que no hace
// falta ninguna columna nueva ni backfill: el mismo pedido da siempre el mismo
// código, en el servidor y en el cliente.
//
// El alfabeto excluye 0, 1, I, O y L a propósito: el código se lee por teléfono
// entre el comercio, el repartidor y el cliente, y esos cinco son los que se
// confunden al dictarlos.
const ALFABETO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const LARGO = 6;

export function orderCode(id: string): string {
  // 12 dígitos hex = 48 bits de los 122 aleatorios del UUID. Con 6 caracteres
  // de un alfabeto de 31 son ~887 millones de combinaciones: de sobra para que
  // dos pedidos vivos no compartan código.
  const hex = id.replace(/-/g, "").slice(0, 12);
  let n = BigInt("0x" + hex);
  const base = BigInt(ALFABETO.length);
  let out = "";
  for (let i = 0; i < LARGO; i++) {
    out = ALFABETO[Number(n % base)] + out;
    n /= base;
  }
  return out;
}
