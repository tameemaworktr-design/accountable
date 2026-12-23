import type { Contact, Organization } from "../frontend/src/api/types";
import { day, expect, read, row, shownDate, test } from "./fixtures";

test("add, search, sort, edit and delete a deal", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("Aqueduct sensors");
  await page.getByLabel("Main contact").selectOption("Priya Raman (Northwind Trading)");
  await expect(page.getByLabel("Organization").locator("option:checked")).toHaveText("Northwind Trading");
  await page.getByLabel("Stage").selectOption("Proposal");
  await expect(page.getByLabel("Probability, %")).toHaveValue("50");
  await page.getByLabel("Probability, %").fill("55");
  await page.getByLabel("Value, US dollars").fill("2,000,000");
  await page.getByLabel("Expected close").fill(day(-1));
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  await page.reload();
  const added = row(page, "Aqueduct sensors");
  for (const text of [
    "Northwind Trading",
    "Priya Raman",
    "Proposal",
    "$2,000,000",
    "55%",
    "Late",
    shownDate(day(-1)),
  ]) {
    await expect(added).toContainText(text);
  }

  const rows = page.locator("tbody tr");
  await page.getByRole("button", { name: "Value, US$" }).click();
  await expect(rows.last()).toContainText("Window display screens");
  await page.getByRole("button", { name: "Value, US$" }).click();
  await expect(rows.first()).toContainText("Aqueduct sensors");
  await expect(rows.last()).toContainText("Window display screens");
  await page.getByRole("button", { name: "Stage" }).click();
  await expect(rows.first()).toContainText("New");
  await expect(rows.last()).toContainText("Lost");

  await page.getByRole("searchbox").fill("priya");
  await expect(rows).toHaveCount(2);
  await page.getByRole("button", { name: "Edit Aqueduct sensors" }).click();
  await page.getByLabel("Stage").selectOption("Won");
  await expect(page.getByLabel("Closed")).toHaveValue(day());
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(added).toContainText("Won");
  await expect(added).toContainText("100%");
  await expect(added).toContainText(shownDate(day()));

  await page.getByRole("button", { name: "Delete Aqueduct sensors" }).click();
  await expect(page.getByRole("alertdialog")).toContainText(
    "1 timeline entry that is also on a contact's timeline will be kept.",
  );
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(rows).toHaveCount(1);
  await page.reload();
  await expect(rows).toHaveCount(60);
});

test("deleting a deal keeps its organization and contact, and its name in the timeline", async ({ page, app }) => {
  await page.goto("/deals");
  await page.getByRole("link", { name: "Regional rollout" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/deals$/);
  await expect(row(page, "Regional rollout")).toHaveCount(0);
  expect([
    (await read<Contact[]>(app, "contacts")).length,
    (await read<Organization[]>(app, "organizations")).length,
  ]).toEqual([60, 25]);
  await page.goto("/contacts/1");
  await expect(page.getByText("Regional rollout (deleted deal)").first()).toBeVisible();
});
