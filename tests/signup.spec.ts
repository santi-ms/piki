import { test, expect } from "@playwright/test";
import { randomEmail } from "./helpers";

test.describe("Signup happy path", () => {
  test("cliente signup shows 'Revisá tu email' confirmation screen", async ({
    page,
  }) => {
    await page.goto("/registro");

    // The default tab is "Cliente" — confirm we're on it.
    await expect(
      page.getByRole("tab", { name: /cliente/i }),
    ).toHaveAttribute("aria-selected", "true");

    const email = randomEmail();
    await page.getByLabel(/nombre y apellido/i).fill("Test Piki");
    await page.getByLabel("Email").fill(email);
    // Phone is optional for cliente — leave blank to keep it lean.
    await page.getByLabel("Contraseña").fill("password1234");

    await page
      .getByRole("button", { name: /crear cuenta/i })
      .first()
      .click();

    // We can't validate the email link from CI, so we stop here.
    await expect(page.getByText(/revisá tu email/i)).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(email)).toBeVisible();
  });
});
