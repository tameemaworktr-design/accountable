import type { Deal } from "../frontend/src/api/types";
import { expect, read, row, test } from "./fixtures";

test("add, search, sort, edit and delete a contact", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name").fill("Aaron Zimmer");
  await page.getByLabel("Email").fill("not an email");
  await page.getByRole("dialog").getByLabel("Organization").selectOption("Redfern Logistics");
  await page.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByText("Enter a full email address")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Aaron Zimmer");
  await page.getByLabel("Email").fill("aaron@example.com");
  await page.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByText("Contact saved")).toBeVisible();
  await page.reload();
  await expect(row(page, "Aaron Zimmer")).toContainText("Lead");
  await expect(row(page, "Aaron Zimmer")).toContainText("Redfern Logistics");

  await page.getByRole("searchbox").fill("AARON@");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "Job title" }).click();
  await expect(page.locator("tbody tr").last()).toContainText(/Aaron Zimmer|Hugo Lambert/);
  await page.getByRole("button", { name: "Job title" }).click();
  await expect(page.locator("tbody tr").last()).toContainText(/Aaron Zimmer|Hugo Lambert/);

  await page.getByRole("button", { name: "Edit Aaron Zimmer" }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("Qualified");
  await page.getByRole("button", { name: "Save contact" }).click();
  await expect(row(page, "Aaron Zimmer")).toContainText("Qualified");

  await page.getByRole("button", { name: "Delete Aaron Zimmer" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(row(page, "Aaron Zimmer")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("tbody tr")).toHaveCount(60);
});

test("deleting a contact keeps their deals", async ({ page, app }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Delete Marcus Hale" }).click();
  const question = page.getByRole("alertdialog");
  await expect(question).toContainText("Their 3 deals will be kept, with no main contact.");
  await expect(question).toContainText("1 timeline entry will be deleted.");
  await question.getByRole("button", { name: "Delete" }).click();
  await expect(row(page, "Marcus Hale")).toHaveCount(0);
  await page.goto("/deals");
  await expect(row(page, "Head office refit")).toContainText("Kestrel Construction");
  await expect(row(page, "Head office refit")).not.toContainText("Marcus Hale");
  expect((await read<Deal[]>(app, "deals")).length).toBe(60);
});
