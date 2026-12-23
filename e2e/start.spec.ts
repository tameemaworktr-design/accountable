import { expect, test } from "./fixtures";

test("opens on the dashboard, and all five sections show sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dashboard");
  await expect(page.getByText("30 open deals")).toBeVisible();

  const menu = page.getByRole("navigation", { name: "Main" });
  await expect(menu.getByRole("link")).toHaveText(["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"]);
  for (const [section, sample] of [
    ["Organizations", "Northwind Trading"],
    ["Contacts", "Priya Raman"],
    ["Deals", "Regional rollout"],
    ["Pipeline", "Regional rollout"],
  ] as const) {
    await menu.getByRole("link", { name: section }).click();
    await expect(page).toHaveTitle(`${section} - Accountable`);
    await expect(page.getByRole("link", { name: sample, exact: true }).first()).toBeVisible();
  }
});
