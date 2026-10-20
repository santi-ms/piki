/** Misma regla en el formulario y en la acción que recibe el pedido. */
export function usablePhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && !/^(\d)\1+$/.test(digits);
}

export function usableGuestName(name: string): boolean {
  return name.trim().replace(/\s+/g, " ").length >= 3;
}
