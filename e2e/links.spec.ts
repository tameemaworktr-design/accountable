import { expect, read, test } from "./fixtures";

test("contacts can be filtered by status", async ({ page, app }) => {
  const contacts = await read<{ status: string }[]>(app, "contacts");
  await page.goto("/contacts");
  const filter = page.getByRole("group", { name: "Show contacts by status" });
  for (const [button, status, label] of [
    ["Leads", "lead", "Lead"],
    ["Qualified", "qualified", "Qualified"],
    ["Customers", "customer", "Customer"],
  ] as const) {
    const expected = contacts.filter((contact) => contact.status === status).length;
    await filter.getByRole("button", { name: button }).click();
    await expect(filter.getByRole("button", { name: button })).toContainText(String(expected));
    await expect(page.locator("tbody tr")).toHaveCount(expected);
    await expect(page.locator("tbody").getByText(label, { exact: true })).toHaveCount(expected);
  }
  await page.getByRole("searchbox").fill("redfern");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await filter.getByRole("button", { name: "All" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(3);
});

test("each record's page leads to the records it's linked to", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Northwind Trading" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Trading");
  await expect(page.getByRole("region", { name: /^Contacts/ }).getByRole("link")).toHaveText([
    "Grace Okoro",
    "Leo Whitlock",
    "Priya Raman",
    "Tom Ashby",
  ]);
  await expect(page.getByRole("region", { name: /^Deals/ }).getByRole("link")).toHaveText([
    "Regional rollout",
    "Supplier portal",
    "Warehouse scanners",
  ]);

  await page.getByRole("link", { name: "Priya Raman" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Priya Raman");
  await expect(
    page.getByRole("region", { name: "Details" }).getByRole("link", { name: "Northwind Trading" }),
  ).toBeVisible();

  await page
    .getByRole("region", { name: /^Deals/ })
    .getByRole("link", { name: "Regional rollout" })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Regional rollout");
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("$124,000");
  await expect(details).toContainText("$99,200");
  await details.getByRole("link", { name: "Priya Raman" }).click();
  await expect(page).toHaveURL(/\/contacts\/1$/);
});

test("adding from an organization's page starts with it filled in", async ({ page }) => {
  await page.goto("/organizations/1");
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByLabel("Organization").locator("option:checked")).toHaveText("Northwind Trading");
  await page.getByLabel("Name").fill("Nina New");
  await page.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByRole("region", { name: /^Contacts/ }).getByRole("link", { name: "Nina New" })).toBeVisible();
  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByLabel("Organization").locator("option:checked")).toHaveText("Northwind Trading");
  await page.getByLabel("Name").fill("Brand new deal");
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(
    page.getByRole("region", { name: /^Deals/ }).getByRole("link", { name: "Brand new deal" }),
  ).toBeVisible();
});

test("a missing record says so, with a way back", async ({ page, allowConsole }) => {
  allowConsole(/404/);
  for (const [address, kind] of [
    ["/organizations/999", "organization"],
    ["/contacts/999", "contact"],
    ["/deals/999", "deal"],
    ["/deals/nonsense", "deal"],
  ] as const) {
    await page.goto(address);
    await expect(page.getByText(`This ${kind} no longer exists.`)).toBeVisible();
    await page.getByRole("link", { name: `Go to ${kind}s` }).click();
    await expect(page.locator("tbody tr").first()).toBeVisible();
  }
  await page.goto("/nowhere");
  await expect(page.getByText("There's nothing at this address.")).toBeVisible();
});
