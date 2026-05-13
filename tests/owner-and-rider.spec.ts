import { test, expect } from "@playwright/test";
import {
  login,
  DEMO_OWNER,
  DEMO_RIDER,
  DEMO_PASSWORD,
} from "./helpers";

test("demo-owner login lands in /admin", async ({ page }) => {
  await login(page, DEMO_OWNER, DEMO_PASSWORD);
  // /admin may redirect into /admin/<slug> if the user has an approved
  // comercio, or render a pending screen otherwise. Either is acceptable.
  await page.waitForURL(/\/admin(\b|\/)/, { timeout: 20_000 });
  await expect(page).toHaveURL(/\/admin/);
});

test("demo-rider login lands in /rider", async ({ page }) => {
  await login(page, DEMO_RIDER, DEMO_PASSWORD);
  await page.waitForURL(/\/rider(\b|\/)/, { timeout: 20_000 });
  await expect(page).toHaveURL(/\/rider/);
});
