import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const box = (page: Page) => page.getByRole("combobox", { name: "Search everything" });

test("finds an organization, a contact and a deal by part of a name, in any case", async ({ page }) => {
  await page.goto("/pipeline");
  for (const [typed, group, name] of [
    ["WIND trad", "Organizations", "Northwind Trading"],
    ["iya ram", "Contacts", "Priya Raman"],
    ["NAL ROLL", "Deals", "Regional rollout"],
  ] as const) {
    await box(page).fill(typed);
    await page.getByRole("group", { name: group }).getByRole("option", { name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(box(page)).toHaveValue("");
  }
});

test("works by keyboard alone, and finds a record just added", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Zinnia Works");
  await page.getByRole("button", { name: "Save organization" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await box(page).focus();
  await page.keyboard.type("zinnia");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zinnia Works");
});

test("the results stay on screen and in front of the page", async ({ page }) => {
  await page.goto("/contacts");
  await box(page).fill("a");
  const last = page.getByRole("option").last();
  await last.scrollIntoViewIfNeeded();
  await last.hover();
  await expect(last).toBeInViewport();
  await expect(last).toHaveAttribute("aria-selected", "true");
});
