import type { Contact, Deal, Organization } from "../frontend/src/api/types";
import { expect, send, SIGNED_OUT, signIn, test } from "./fixtures";
import { SAM } from "./servers";

test("each record and activity shows who added it and who last changed it", async ({ page, app, browser }) => {
  const organization = await send<Organization>(app, "POST", "organizations", { name: "Fennel and Co" });
  const contact = await send<Contact>(app, "POST", "contacts", { name: "Rosa Fennel" });
  const deal = await send<Deal>(app, "POST", "deals", { name: "Fennel supply", contact_id: contact.id });
  const addresses = [`/organizations/${organization.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`];

  // Alex logs an activity on the screen
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Description").fill("Agreed the delivery days");
  await page.getByRole("button", { name: "Save activity" }).click();
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline).toContainText("Added by Alex Rivera");

  // Sam, who has no name in Supabase, edits each record on another computer
  const theirs = await browser.newContext({ baseURL: app.url, storageState: SIGNED_OUT });
  const screen = await theirs.newPage();
  await screen.goto("/");
  await signIn(screen, SAM);
  for (const address of addresses) {
    await screen.getByRole("heading", { level: 1 }).waitFor();
    await screen.goto(address);
    await screen.getByRole("button", { name: "Edit", exact: true }).click();
    const name = screen.getByLabel("Name");
    await name.fill(`${await name.inputValue()} (new)`);
    await screen.getByRole("button", { name: /^Save/ }).click();
    await expect(screen.getByRole("heading", { level: 1 })).toContainText("(new)");
  }
  await theirs.close();

  for (const address of addresses) {
    await page.goto(address);
    const details = page.getByRole("region", { name: "Details" });
    await expect(details).toContainText("Added byAlex Rivera");
    await expect(details).toContainText(`Last changed by${SAM}`);
  }

  await page.goto("/");
  const recent = page.getByRole("region", { name: "Recent activity" }).getByRole("listitem");
  await expect(recent.filter({ hasText: "Agreed the delivery days" })).toContainText("Added by Alex Rivera");
  await page.goto("/organizations/1");
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Added bySample data");
});
