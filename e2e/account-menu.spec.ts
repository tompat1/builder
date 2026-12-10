import { expect, test } from "@playwright/test";

test("account settings support keyboard navigation and visible hover feedback", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("builder.onboarding", "seen"));
  await page.goto("/build");

  const trigger = page.locator("#btn-account:visible, #btn-account-mobile:visible").first();
  await trigger.focus();
  await page.keyboard.press("Enter");

  const popover = page.locator("#account-popover");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(popover).toHaveAttribute("role", "dialog");
  await expect(popover).toHaveAttribute("aria-modal", "false");
  await expect(page.locator("#account-close")).toBeFocused();

  const accountTab = page.locator("#account-tab-account");
  const settingsTab = page.locator("#account-tab-settings");
  await page.keyboard.press("Tab");
  await expect(accountTab).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(settingsTab).toBeFocused();

  const firstSwitch = page.getByRole("switch").first();
  await expect(firstSwitch).toBeVisible();
  const hitArea = await firstSwitch.boundingBox();
  expect(hitArea?.width).toBeGreaterThanOrEqual(44);
  expect(hitArea?.height).toBeGreaterThanOrEqual(44);

  const settingsRow = firstSwitch.locator("..");
  await settingsRow.hover();
  await expect(settingsRow).toHaveCSS("background-color", "rgb(248, 250, 252)");

  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
