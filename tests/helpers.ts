import type { Page } from "@playwright/test";

export const DEMO_PASSWORD = "demo1234";
export const DEMO_CUSTOMER = "demo-customer@piki.local";
export const DEMO_OWNER = "demo-owner@piki.local";
export const DEMO_RIDER = "demo-rider@piki.local";

// Fills /iniciar-sesion and submits. Does NOT assert the result — let the
// caller verify the redirect destination.
export async function login(page: Page, email: string, password: string) {
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: /ingresar/i }).click();
}

// Generates a fresh-but-deterministic email for signup tests. Uses subaddress
// so the same mailbox catches them all but Supabase treats each as unique.
export function randomEmail(): string {
  const id = Math.random().toString(36).slice(2, 10);
  return `piki-test+${id}@example.com`;
}
