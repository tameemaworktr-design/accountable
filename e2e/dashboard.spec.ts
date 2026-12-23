import type { DashboardFigures, Deal, MonthWon } from "../frontend/src/api/types";
import { day, dealNamed, expect, read, send, test } from "./fixtures";

type DealWithRevenue = Deal & { expected_revenue: number };

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

test("figures match the records", async ({ page, app }) => {
  const deals = await read<DealWithRevenue[]>(app, "deals");
  const open = deals.filter((d) => !["Won", "Lost"].includes(d.stage));
  const sum = (list: DealWithRevenue[], f: (d: DealWithRevenue) => number) =>
    list.reduce((total, d) => total + f(d), 0);
  await page.goto("/");
  const lead = page.getByRole("region", { name: "Open pipeline" });
  await expect(lead).toContainText(money(sum(open, (d) => d.expected_revenue)));
  await expect(lead).toContainText(money(sum(open, (d) => d.value ?? 0)));
  await expect(lead).toContainText(`${open.length} open deals`);
  for (const stage of ["New", "Qualified", "Proposal", "Negotiation"]) {
    const here = open.filter((d) => d.stage === stage);
    const link = lead.getByRole("link", { name: stage });
    await expect(link).toContainText(money(sum(here, (d) => d.value ?? 0)));
    await expect(link).toContainText(`${money(sum(here, (d) => d.expected_revenue))} expected`);
  }

  for (const chart of ["Revenue won", "Deals won", "Sales funnel"]) {
    await page.getByRole("button", { name: `View ${chart} as table` }).click();
  }
  const won = deals.filter((d) => d.stage === "Won" && d.close_date?.startsWith(day().slice(0, 7)));
  const lastCell = (name: string) =>
    page.getByRole("region", { name }).locator("tbody tr").last().locator("td").first();
  await expect(lastCell("Revenue won")).toHaveText(money(sum(won, (d) => d.value ?? 0)));
  await expect(lastCell("Deals won")).toHaveText(String(won.length));
  await expect(lastCell("Sales funnel")).toHaveText(
    money(
      sum(
        deals.filter((d) => d.stage === "Won"),
        (d) => d.value ?? 0,
      ),
    ),
  );
  await expect(page.getByRole("region", { name: "Revenue won" }).locator("tbody tr")).toHaveCount(12);
});

test("winning a deal and adding a follow-up change it, without a manual refresh", async ({ page, app }) => {
  const before = await read<DashboardFigures>(app, "dashboard");
  await page.goto("/");
  await expect(page.getByText("30 open deals")).toBeVisible();
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await page.getByRole("button", { name: "Edit Regional rollout" }).click();
  await page.getByLabel("Stage").selectOption("Won");
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByText("Deal saved")).toBeVisible();
  const { id } = await dealNamed(app, "Regional rollout");
  await send(app, "POST", "activities", {
    type: "call",
    deal_id: id,
    description: "Plan the kick-off",
    follow_up_date: day(3),
  });
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByText("29 open deals")).toBeVisible();
  await expect(page.getByText(money(before.months[11]!.value + 124000)).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Upcoming" })).toContainText("Plan the kick-off");
});

test("links open the matching record or the board", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("region", { name: "Open pipeline" }).getByRole("link", { name: "Proposal" }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  for (const panel of ["Follow-ups", "Recent activity"]) {
    await page.goto("/");
    const link = page.getByRole("region", { name: panel }).getByRole("link").first();
    const name = await link.textContent();
    await link.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name!);
  }
});

test("charts show exact figures on hover and with the keyboard", async ({ page, app }) => {
  const { months } = await read<DashboardFigures>(app, "dashboard");
  const [first, second] = months as [MonthWon, MonthWon];
  await page.goto("/");
  const revenue = page.getByRole("region", { name: "Revenue won" });
  const box = (await revenue.locator("svg.recharts-surface").boundingBox())!;
  await page.mouse.move(box.x + 74, box.y + 120);
  await expect(revenue.locator(".recharts-tooltip-wrapper")).toContainText(money(first.value));
  await page.mouse.move(0, 0);
  for (const [name, figure] of [
    ["Revenue won", money(second.value)],
    ["Deals won", `${second.count} deal`],
  ] as const) {
    const chart = page.getByRole("region", { name });
    await chart.locator("svg.recharts-surface").focus();
    await page.keyboard.press("ArrowRight");
    await expect(chart.locator(".recharts-tooltip-wrapper")).toContainText(figure);
  }
});

test("a dashboard left open past midnight loads the new day's figures", async ({ page }) => {
  await page.clock.install({ time: new Date() });
  await page.goto("/");
  await expect(page.getByText("30 open deals")).toBeVisible();
  const asked = page.waitForRequest((request) => request.url().endsWith("/api/dashboard"), { timeout: 5_000 });
  await page.clock.fastForward("24:00:00");
  await asked;
});
