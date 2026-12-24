import type { Contact, Deal } from "../frontend/src/api/types";
import { expect, remove, send, test } from "./fixtures";

test("no page scrolls sideways at 1280 px", async ({ page }) => {
  for (const address of [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    "/organizations/1",
    "/contacts/1",
    "/deals/25",
  ]) {
    await page.goto(address);
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { wide, screen } = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth,
      screen: innerWidth,
    }));
    expect(wide, address).toBeLessThanOrEqual(screen);
  }
});

test("long names and large values don't make a page scroll sideways", async ({ page, app }) => {
  const long = "Extraordinarily".repeat(12);
  const contact = await send<Contact>(app, "POST", "contacts", { name: long, phone: "5".repeat(60) });
  const deal = await send<Deal>(app, "POST", "deals", { name: long, contact_id: contact.id, value: 1_000_000_000 });
  await send(app, "POST", "activities", {
    type: "note",
    deal_id: deal.id,
    description: long,
    follow_up_date: "2020-01-01",
  });
  const gone = await send<Deal>(app, "POST", "deals", { name: long, contact_id: contact.id });
  await send(app, "POST", "activities", { type: "note", deal_id: gone.id, description: "On a deleted deal" });
  await remove(app, `deals/${gone.id}`);

  for (const address of ["/", "/contacts", "/deals", "/pipeline", `/contacts/${contact.id}`, `/deals/${deal.id}`]) {
    await page.goto(address);
    await expect(page.getByText(long).first()).toBeVisible();
    const { wide, screen } = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth,
      screen: innerWidth,
    }));
    expect.soft(wide, address).toBeLessThanOrEqual(screen);
  }

  await page.goto("/pipeline");
  const card = page.getByRole("group", { name: long, exact: true });
  await expect(card).toBeVisible();
  expect(await card.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
});

test("the pipeline fits the screen, so only its columns scroll", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByRole("group", { name: "Regional rollout", exact: true })).toBeVisible();
  const { tall, screen } = await page.evaluate(() => ({
    tall: document.documentElement.scrollHeight,
    screen: innerHeight,
  }));
  expect(tall).toBeLessThanOrEqual(screen);
});
