// Modo mantenimiento: con true, todas las pantallas de cliente (el grupo
// (app)) muestran el aviso y no consultan la base.
//
// Es una constante del código y no una fila en la base a propósito: se usa
// justo cuando la base no responde, y un aviso que depende de la base no se
// vería. Para prenderlo o apagarlo se cambia acá y se publica en main.
export const MODO_MANTENIMIENTO = false;
