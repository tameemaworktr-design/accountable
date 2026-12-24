import type { Page } from "@playwright/test";
import { chooseTheme, expect, openMenu, test } from "./fixtures";

const LIGHT = "rgb(240, 244, 245)";
const DARK = "rgb(4, 35, 46)";
const hasBackground = (page: Page, color: string) =>
  expect(page.locator("body")).toHaveCSS("background-color", color, { timeout: 2_000 });

for (const [theme, onLight, onDark] of [
  ["Light", LIGHT, LIGHT],
  ["Dark", DARK, DARK],
  ["System", LIGHT, DARK],
] as const) {
  test(`${theme} is remembered after a reload, with no flash, whatever the device is set to`, async ({ page }) => {
    await page.goto("/deals");
    await chooseTheme(page, theme);
    // Held back, so the only colors on show are the ones the page opens with
    await page.route("**/src/main.tsx*", () => {});
    for (const [colorScheme, expected] of [
      ["light", onLight],
      ["dark", onDark],
    ] as const) {
      await page.emulateMedia({ colorScheme });
      await page.reload({ waitUntil: "commit" });
      await hasBackground(page, expected);
      await expect(page.locator("#root")).toBeEmpty();
    }
    await page.unrouteAll();
    await page.reload();
    await expect((await openMenu(page)).getByRole("menuitemradio", { name: theme })).toBeChecked();
  });
}

test("System follows the device while the page is open, and keeps what was typed", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/deals");
  await chooseTheme(page, "System");
  await page.getByRole("searchbox").fill("priya");
  await hasBackground(page, LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await hasBackground(page, DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await hasBackground(page, LIGHT);
  await expect(page.getByRole("searchbox")).toHaveValue("priya");
});

test("the menu says who is signed in, and works by keyboard", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "AR, your menu" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toContainText("Alex Rivera");
  await expect(page.getByRole("menu")).toContainText("alex@example.com");
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in");
});
