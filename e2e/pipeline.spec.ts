import type { Page } from "@playwright/test";
import type { Contact } from "../frontend/src/api/types";
import { day, dealNamed, expect, read, shownDate, test } from "./fixtures";

const column = (page: Page, stage: string) => page.getByRole("region", { name: stage, exact: true });
const card = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const names = (page: Page, stage: string) => column(page, stage).getByRole("heading", { level: 3 }).allTextContents();
const totals = (page: Page) => page.locator("dl[aria-label='Open deals'] dd").allTextContents();

/** Drags a card with the mouse to a point in something else, in steps like a hand would. */
async function drag(page: Page, name: string, target: ReturnType<typeof card>, part: number) {
  const from = (await card(page, name).boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + 30, from.y + 40);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 50, { steps: 3 });
  await page.mouse.move(to.x + 40, to.y + to.height * part, { steps: 12 });
  // The other cards take a moment to make room
  await page.waitForTimeout(250);
  await page.mouse.up();
}

const saved = (page: Page) => page.waitForResponse((answer) => answer.url().endsWith("/move") && answer.ok());

test.beforeEach(async ({ page }) => {
  await page.goto("/pipeline");
  await expect(card(page, "Regional rollout")).toBeVisible();
});

test("dragging to another column changes the stage, probability and totals at once", async ({ page }) => {
  const [count, value, expected] = await totals(page);
  expect([count, value]).toEqual(["30", "$1,202,400"]);
  const done = saved(page);
  await drag(page, "Warehouse scanners", card(page, "Site safety system"), 0.3);
  // 54,000 goes from 25% to 50%
  const after = `$${(Number(expected!.replace(/\D/g, "")) + 13500).toLocaleString("en-US")}`;
  expect(await totals(page)).toEqual([count, value, after]);
  await done;
  const order = await names(page, "Proposal");
  expect(order.indexOf("Warehouse scanners")).toBe(order.indexOf("Site safety system") - 1);

  await page.reload();
  await expect(card(page, "Warehouse scanners")).toContainText("50%");
  expect(await names(page, "Proposal")).toEqual(order);
  expect(await totals(page)).toEqual([count, value, after]);
  await page.goto("/deals");
  await expect(page.getByRole("row", { name: /Warehouse scanners/ })).toContainText("Proposal");
});

test("a card dropped higher or lower in its own column stays there", async ({ page }) => {
  let done = saved(page);
  await drag(page, "Regional rollout", card(page, "Head office refit"), 0.7);
  await done;
  expect((await names(page, "Negotiation")).slice(0, 3)).toEqual([
    "Turbine monitoring",
    "Head office refit",
    "Regional rollout",
  ]);
  done = saved(page);
  await drag(page, "Head office refit", card(page, "Turbine monitoring"), 0.2);
  await done;
  const order = ["Head office refit", "Turbine monitoring", "Regional rollout"];
  expect((await names(page, "Negotiation")).slice(0, 3)).toEqual(order);
  await page.reload();
  await expect(card(page, "Regional rollout")).toBeVisible();
  expect((await names(page, "Negotiation")).slice(0, 3)).toEqual(order);
});

test("a card can be dropped into an empty column", async ({ page, app }) => {
  for (const { id, stage } of await read<{ id: number; stage: string }[]>(app, "deals")) {
    if (stage === "Qualified") await fetch(`${app.api}/deals/${id}`, { method: "DELETE" });
  }
  await page.reload();
  await expect(card(page, "Regional rollout")).toBeVisible();
  await expect(column(page, "Qualified")).toContainText("$0");
  const done = saved(page);
  await drag(page, "Fleet tracking trial", column(page, "Qualified"), 0.6);
  await done;
  await page.reload();
  await expect(column(page, "Qualified").getByRole("heading", { level: 3 })).toHaveText(["Fleet tracking trial"]);
});

test("cards move with the keyboard, within a column and between them", async ({ page }) => {
  const press = async (...keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.waitForTimeout(300);
    }
  };
  let done = saved(page);
  await card(page, "Regional rollout").focus();
  await press("Space", "ArrowDown", "Space");
  await done;
  expect((await names(page, "Negotiation")).slice(0, 2)).toEqual(["Turbine monitoring", "Regional rollout"]);
  done = saved(page);
  await card(page, "Regional rollout").focus();
  await press("Space", "ArrowLeft", "Space");
  await done;
  await expect(column(page, "Proposal").getByRole("group", { name: "Regional rollout" })).toBeVisible();
  await card(page, "Regional rollout").focus();
  await press("Space", "ArrowRight", "Escape");
  await page.reload();
  await expect(column(page, "Proposal").getByRole("group", { name: "Regional rollout" })).toContainText("50%");
});

test("winning a deal sets its date and makes its contact a customer, and reopening asks for a date", async ({
  page,
  app,
}) => {
  expect((await read<Contact>(app, "contacts/1")).status).toBe("qualified");
  let done = saved(page);
  await drag(page, "Regional rollout", column(page, "Won").getByRole("group").first(), 0.3);
  await done;
  await expect(column(page, "Won").getByRole("group", { name: "Regional rollout" })).toContainText(shownDate(day()));
  expect((await totals(page))[0]).toBe("29");
  expect((await read<Contact>(app, "contacts/1")).status).toBe("customer");

  for (const answer of ["Save date", "Skip"]) {
    done = saved(page);
    await drag(page, "Regional rollout", card(page, "Turbine monitoring"), 0.3);
    await done;
    const question = page.getByRole("dialog", { name: "When do you expect to close Regional rollout?" });
    if (answer === "Save date") await question.getByLabel("Expected close").fill(day(20));
    // dnd-kit ignores clicks for 50 ms after a drop, which is quicker than a person but not than a test
    await page.waitForTimeout(100);
    await question.getByRole("button", { name: answer }).click();
    await expect(question).toHaveCount(0);
    await expect(card(page, "Regional rollout")).toContainText(
      answer === "Skip" ? "No close date" : shownDate(day(20)),
    );
    if (answer === "Skip") break;
    done = saved(page);
    await drag(page, "Regional rollout", column(page, "Won").getByRole("group").first(), 0.3);
    await done;
  }
  expect((await read<Contact>(app, "contacts/1")).status).toBe("customer");
});

test("a deal added in a column starts at that stage, on top", async ({ page }) => {
  await page.getByRole("button", { name: "Add deal to Proposal" }).click();
  await expect(page.getByLabel("Stage")).toHaveValue("Proposal");
  await page.getByLabel("Name").fill("Straight to proposal");
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(card(page, "Straight to proposal")).toContainText("50%");
  expect((await names(page, "Proposal"))[0]).toBe("Straight to proposal");
});

test("late deals are labelled, and a card's name opens the deal", async ({ page, app }) => {
  const late = (await read<{ late: boolean; name: string }[]>(app, "deals")).filter((deal) => deal.late);
  await expect(page.getByText("Late", { exact: true })).toHaveCount(late.length);
  for (const { name } of late) await expect(card(page, name)).toContainText("Late");
  await page.getByRole("link", { name: "Regional rollout" }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
});

test("quick moves one after another are all saved, in order", async ({ page, app }) => {
  await page.route("**/move", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await drag(page, "Regional rollout", card(page, "Site safety system"), 0.3);
  await drag(page, "Regional rollout", card(page, "Guest wifi upgrade"), 0.3);
  await drag(page, "Turbine monitoring", card(page, "Site safety system"), 0.3);
  const shown = await Promise.all(["Qualified", "Proposal", "Negotiation"].map((stage) => names(page, stage)));
  await expect.poll(async () => (await dealNamed(app, "Turbine monitoring")).stage).toBe("Proposal");
  await page.unrouteAll({ behavior: "wait" });
  await page.reload();
  await expect(card(page, "Regional rollout")).toBeVisible();
  expect(await Promise.all(["Qualified", "Proposal", "Negotiation"].map((stage) => names(page, stage)))).toEqual(shown);
});

test("after quick moves, a new date is asked for each deal left open, and no others", async ({ page }) => {
  for (const name of ["Regional rollout", "Turbine monitoring"]) {
    const done = saved(page);
    await drag(page, name, column(page, "Won").getByRole("group").first(), 0.3);
    await done;
  }
  await page.route("**/move", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  const question = page.getByRole("dialog");

  // Reopened, then won again before the first move is saved
  await drag(page, "Regional rollout", card(page, "Site safety system"), 0.3);
  await drag(page, "Regional rollout", column(page, "Won").getByRole("group").first(), 0.3);
  await saved(page);
  await saved(page);
  await page.waitForTimeout(300);
  await expect(question).toHaveCount(0);

  // Two reopened one after the other
  await drag(page, "Regional rollout", card(page, "Site safety system"), 0.3);
  await drag(page, "Turbine monitoring", card(page, "Site safety system"), 0.3);
  for (const name of ["Regional rollout", "Turbine monitoring"]) {
    await expect(question).toHaveAccessibleName(`When do you expect to close ${name}?`);
    await question.getByRole("button", { name: "Skip" }).click();
  }
  await expect(question).toHaveCount(0);
  await page.unrouteAll({ behavior: "wait" });
});

test("the arrow keys reach the next column, even an empty one, and move one place within a column", async ({
  page,
  app,
}) => {
  for (const { id, stage } of await read<{ id: number; stage: string }[]>(app, "deals")) {
    if (stage === "Proposal") await fetch(`${app.api}/deals/${id}`, { method: "DELETE" });
  }
  await page.reload();
  const moving = "Regional rollout";
  for (const [keys, stage] of [
    [["ArrowLeft"], "Proposal"],
    [["ArrowLeft"], "Qualified"],
    [["ArrowRight"], "Proposal"],
    [["ArrowRight", "ArrowRight", "ArrowRight"], "Lost"],
    [["ArrowRight"], "Lost"],
    [["ArrowLeft"], "Won"],
  ] as const) {
    await card(page, moving).focus();
    for (const key of ["Space", ...keys, "Space"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(300);
    }
    await expect(column(page, stage).getByRole("group", { name: moving }), `${keys} to ${stage}`).toBeVisible();
    await expect.poll(async () => (await dealNamed(app, moving)).stage).toBe(stage);
  }

  const before = await names(page, "Negotiation");
  await card(page, before[0]!).focus();
  for (const key of ["Space", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(300);
  }
  await expect.poll(() => names(page, "Negotiation")).toEqual([before[1], before[2], before[0], ...before.slice(3)]);
});
