"use server";

import { searchBusinessesByProduct } from "@/lib/queries";

// Wraps searchBusinessesByProduct as a server action so the BusinessSearch
// client component can call it on debounced typing.
export async function searchByProductServerAction(q: string): Promise<string[]> {
  return searchBusinessesByProduct(q);
}
