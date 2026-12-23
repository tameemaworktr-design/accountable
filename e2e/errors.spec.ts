import { expect, test } from "./fixtures";

const SCREENS = [
  "/",
  "/organizations",
  "/contacts",
  "/deals",
  "/pipeline",
  "/organizations/1",
  "/contacts/1",
  "/deals/1",
];

test("with the backend stopped, every screen explains, and Try again works once it's back", async ({
  page,
  app,
  allowConsole,
}) => {
  allowConsole(/50\d/);
  await app.stopBackend();
  try {
    for (const address of SCREENS) {
      await page.goto(address);
      await expect(page.getByRole("alert")).toContainText("Check that Accountable is still running, then try again.");
      await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    }
  } finally {
    await app.startBackend();
  }
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("region", { name: "Details" })).toBeVisible();
});
