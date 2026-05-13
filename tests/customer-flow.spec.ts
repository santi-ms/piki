import { test, expect } from "@playwright/test";
import { login, DEMO_CUSTOMER, DEMO_PASSWORD } from "./helpers";

test.describe("Customer happy path (demo-customer)", () => {
  test("login redirects to /inicio and shows a business grid", async ({
    page,
  }) => {
    await login(page, DEMO_CUSTOMER, DEMO_PASSWORD);
    await page.waitForURL(/\/inicio(\?.*)?$/, { timeout: 15_000 });

    // Sanity: we hit /inicio and at least one comercio is rendered. The home
    // grid uses anchor tags pointing at /comercio/<slug>, so look for those.
    await expect(
      page.locator('a[href^="/comercio/"]').first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("opening a comercio shows its product list", async ({ page }) => {
    await login(page, DEMO_CUSTOMER, DEMO_PASSWORD);
    await page.waitForURL(/\/inicio(\?.*)?$/);

    const firstBiz = page.locator('a[href^="/comercio/"]').first();
    await firstBiz.waitFor({ state: "visible", timeout: 15_000 });
    await firstBiz.click();
    await page.waitForURL(/\/comercio\//);

    // Each product card has a "+" / Agregar button. If the business has any
    // active products, at least one should be visible.
    const addButtons = page.getByRole("button", { name: /agregar|\+/i });
    await expect(addButtons.first()).toBeVisible({ timeout: 15_000 });
  });

  test("add to cart and reach checkout address form", async ({ page }) => {
    await login(page, DEMO_CUSTOMER, DEMO_PASSWORD);
    await page.waitForURL(/\/inicio(\?.*)?$/);

    // Click first comercio with products.
    await page.locator('a[href^="/comercio/"]').first().click();
    await page.waitForURL(/\/comercio\//);

    // Add one product (first "Agregar" button).
    const addBtn = page
      .getByRole("button", { name: /agregar/i })
      .first();
    await addBtn.waitFor({ state: "visible" });
    await addBtn.click();

    // Navigate to /carrito and proceed to checkout.
    await page.goto("/carrito");
    const checkoutLink = page.getByRole("link", { name: /finalizar|checkout|continuar/i }).first();
    const checkoutBtn = page.getByRole("button", { name: /finalizar|checkout|continuar/i }).first();
    if (await checkoutLink.isVisible().catch(() => false)) {
      await checkoutLink.click();
    } else {
      await checkoutBtn.click();
    }
    await page.waitForURL(/\/checkout/, { timeout: 15_000 });

    // Checkout shows the address form / address picker.
    await expect(
      page.getByText(/direcci[oó]n|enviar a|entrega/i).first(),
    ).toBeVisible({ timeout: 15_000 });
  });
});
