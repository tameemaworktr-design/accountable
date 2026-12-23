import type { Contact, Deal } from "../frontend/src/api/types";
import { expect, read, row, test } from "./fixtures";

test("add, search, sort, edit and delete an organization", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.getByRole("status")).toHaveText("25 organizations");

  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByRole("button", { name: "Save organization" }).click();
  await expect(page.getByText("Enter a name.")).toBeVisible();
  await page.getByLabel("Name").fill("Aardvark Analytics");
  await page.getByLabel("Industry").fill("Research");
  await page.getByLabel("Website").fill("aardvark.example.com");
  await page.getByRole("button", { name: "Save organization" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();
  await page.reload();
  await expect(row(page, "Aardvark Analytics")).toContainText("Research");
  await expect(page.getByRole("link", { name: "aardvark.example.com" })).toHaveAttribute(
    "href",
    "https://aardvark.example.com",
  );

  const names = page.locator("tbody tr td:first-child");
  await expect(names.first()).toHaveText("Aardvark Analytics");
  await page.getByRole("button", { name: "Name" }).click();
  await expect(names.last()).toHaveText("Aardvark Analytics");
  await expect(page.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");

  await page.getByRole("searchbox").fill("RESEARCH");
  await expect(names).toHaveText(["Aardvark Analytics"]);
  await expect(page.getByRole("status")).toHaveText("1 organization");
  await page.getByRole("searchbox").fill("nothing like this");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(names).toHaveCount(26);

  await page.getByRole("button", { name: "Edit Aardvark Analytics" }).click();
  await page.getByLabel("Name").fill("Aardvark Insights");
  await page.getByRole("button", { name: "Save organization" }).click();
  await expect(row(page, "Aardvark Insights")).toBeVisible();

  await page.getByRole("button", { name: "Delete Aardvark Insights" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("It has no contacts or deals.");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(row(page, "Aardvark Insights")).toHaveCount(0);
  await page.reload();
  await expect(names).toHaveCount(25);
});

test("deleting an organization asks with real counts, and keeps its contacts and deals", async ({ page, app }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Northwind Trading" }).click();
  const question = page.getByRole("alertdialog", { name: "Delete Northwind Trading?" });
  await expect(question).toContainText("Its 4 contacts and 3 deals will be kept, with no organization.");
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Northwind Trading")).toBeVisible();

  await page.getByRole("button", { name: "Delete Northwind Trading" }).click();
  await question.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Organization deleted")).toBeVisible();
  await page.goto("/contacts");
  await expect(row(page, "Priya Raman")).not.toContainText("Northwind");
  await page.goto("/deals");
  await expect(row(page, "Regional rollout")).not.toContainText("Northwind");
  expect([(await read<Contact[]>(app, "contacts")).length, (await read<Deal[]>(app, "deals")).length]).toEqual([
    60, 60,
  ]);
});
