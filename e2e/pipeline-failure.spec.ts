import { expect, read, test } from "./fixtures";

test("when a save fails, the card and totals go back and a message explains", async ({ page, allowConsole }) => {
  allowConsole(/500/);
  await page.goto("/pipeline");
  const card = page.getByRole("group", { name: "Regional rollout", exact: true });
  await expect(card).toBeVisible();
  const totals = page.locator("dl[aria-label='Open deals'] dd");
  const before = await totals.allTextContents();
  let refuse = () => {};
  const refused = new Promise<void>((resolve) => (refuse = resolve));
  await page.route("**/move", async (route) => {
    await refused;
    await route.fulfill({ status: 500, body: "" });
  });

  const from = (await card.boundingBox())!;
  const to = (await page.getByRole("region", { name: "Won", exact: true }).boundingBox())!;
  await page.mouse.move(from.x + 30, from.y + 40);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + 200, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole("region", { name: "Won", exact: true }).getByRole("group", { name: "Regional rollout" })).toBeVisible();
  await expect(totals.first()).toHaveText("29");

  refuse();
  await expect(page.getByText("Couldn't move the deal, so it's back where it was.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Negotiation" }).getByRole("heading", { level: 3 }).first()).toHaveText("Regional rollout");
  expect(await totals.allTextContents()).toEqual(before);
});

test("when the board has changed in another tab, the message says so", async ({ page, app, allowConsole }) => {
  allowConsole(/422/);
  await page.goto("/pipeline");
  const card = (name: string) => page.getByRole("group", { name, exact: true });
  const from = (await card("Regional rollout").boundingBox())!;
  const to = (await card("Site safety system").boundingBox())!;
  const { id } = (await read<any[]>(app, "deals")).find((deal) => deal.name === "Site safety system");
  await fetch(`${app.api}/deals/${id}`, { method: "DELETE" });
  await page.mouse.move(from.x + 30, from.y + 40);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + 20, { steps: 12 });
  await page.waitForTimeout(250);
  await page.mouse.up();
  await expect(page.getByText("The board has changed since this card was picked up.")).toBeVisible();
  await expect(card("Site safety system")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Negotiation" }).getByRole("group", { name: "Regional rollout" })).toBeVisible();
});
