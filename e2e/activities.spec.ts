import type { DashboardFigures } from "../frontend/src/api/types";
import { day, expect, read, shownDate, test } from "./fixtures";

for (const [kind, address] of [
  ["contact", "/contacts/1"],
  ["deal", "/deals/25"],
] as const) {
  test(`log, edit and delete an activity on a ${kind}`, async ({ page }) => {
    await page.goto(address);
    const entries = page.getByRole("list", { name: "Timeline" }).getByRole("listitem");
    await expect(entries.first()).toBeVisible();
    const before = await entries.count();

    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByRole("button", { name: "Save activity" }).click();
    await expect(page.getByText("Enter a description.")).toBeVisible();
    await page.getByLabel("Type").selectOption("Call");
    await page.getByLabel("Description").fill("Talked about the plan");
    await page.getByLabel("When it happened").fill(`${day(1)}T09:00`);
    await page.getByRole("button", { name: "Save activity" }).click();
    await expect(page.getByText("This can't be in the future.")).toBeVisible();
    await page.getByLabel("When it happened").fill(`${day(-400)}T09:00`);
    await page.getByRole("button", { name: "Save activity" }).click();
    await expect(entries.last()).toContainText("Talked about the plan");
    await expect(entries).toHaveCount(before + 1);

    await page.getByRole("button", { name: "Edit call: Talked about the plan" }).click();
    await page.getByLabel("Description").fill("Agreed the plan");
    await page.getByLabel("When it happened").fill(`${day()}T00:00`);
    await page.getByRole("button", { name: "Save activity" }).click();
    await expect(entries.first()).toContainText("Agreed the plan");
    await page.reload();
    await expect(entries.first()).toContainText("Today, 0:00");

    await page.getByRole("button", { name: "Delete call: Agreed the plan" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(entries).toHaveCount(before);
    await page.reload();
    await expect(entries).toHaveCount(before);
  });
}

test("a change of stage appears in the deal's and contact's timelines and on the dashboard", async ({ page }) => {
  await page.goto("/deals/25");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Stage").selectOption("Won");
  await page.getByRole("button", { name: "Save deal" }).click();
  const first = page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first();
  await expect(first).toContainText("Moved from Negotiation to Won");
  await expect(first.getByRole("button")).toHaveCount(0);
  await page.goto("/contacts/1");
  await expect(first).toContainText("Moved from Negotiation to Won");
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem").first()).toContainText(
    "Moved from Negotiation to Won",
  );
});

test("a follow-up shows on the dashboard until it's done, and undo and reopen bring it back", async ({ page, app }) => {
  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Description").fill("Send the signed copy");
  await page.getByLabel("Follow-up date").fill(day(-2));
  await page.getByRole("button", { name: "Save activity" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("link", { name: "Dashboard" }).click();
  const overdue = page
    .getByRole("region", { name: "Overdue" })
    .getByRole("listitem")
    .filter({ hasText: "Send the signed copy" });
  await expect(overdue).toContainText(shownDate(day(-2)));
  const tick = page.getByRole("checkbox", { name: "Done: Send the signed copy" });
  await tick.click();
  await expect(overdue).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(overdue).toHaveCount(1);
  await tick.click();
  await expect(overdue).toHaveCount(0);

  await page.goto("/contacts/1");
  await expect(tick).toBeChecked();
  await tick.click();
  await expect(tick).not.toBeChecked();
  await expect
    .poll(async () =>
      (await read<DashboardFigures>(app, "dashboard")).follow_ups.some((f) => f.description === "Send the signed copy"),
    )
    .toBe(true);
});
