import { expect, row, test } from "./fixtures";

test("changes survive stopping and starting, and reset brings the sample data back while it runs", async ({
  page,
  app,
}) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Still here");
  await page.getByRole("button", { name: "Save organization" }).click();
  await expect(row(page, "Still here")).toBeVisible();

  await app.stopBackend();
  await app.startBackend();
  await page.reload();
  await expect(row(page, "Still here")).toBeVisible();

  app.reset();
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("25 organizations");
  await expect(row(page, "Still here")).toHaveCount(0);
});
