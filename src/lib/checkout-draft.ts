import { z } from "zod";

const draftSchema = z.object({
  expiresAt: z.number(),
  phone: z.string().max(40),
  nombre: z.string().max(80),
  notes: z.string().max(2000),
  addressMode: z.enum(["saved", "new"]),
  savedId: z.string(),
  na: z.object({
    label: z.string(), street: z.string(), number: z.string(),
    apartment: z.string(), neighborhood: z.string(), reference: z.string(),
    is_default: z.boolean(),
  }),
  coords: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  coordsFromGoogle: z.boolean(),
  coordsManual: z.boolean(),
});
export type CheckoutDraft = z.infer<typeof draftSchema>;

export function readCheckoutDraft(key: string): CheckoutDraft | null {
  try {
    const parsed = draftSchema.safeParse(JSON.parse(sessionStorage.getItem(key) ?? "null"));
    if (parsed.success && parsed.data.expiresAt > Date.now()) return parsed.data;
    sessionStorage.removeItem(key);
  } catch { /* Almacenamiento deshabilitado: el formulario sigue funcionando. */ }
  return null;
}

export function saveCheckoutDraft(key: string, draft: Omit<CheckoutDraft, "expiresAt">) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...draft, expiresAt: Date.now() + 60 * 60 * 1000 }));
  } catch { /* No bloquear un pedido por cuota o modo privado. */ }
}

export function removeCheckoutDraft(key: string) {
  try { sessionStorage.removeItem(key); } catch { /* opcional */ }
}
