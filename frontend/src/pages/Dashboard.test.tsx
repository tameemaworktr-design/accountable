import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { DashboardFigures, FollowUp } from "../api/types";
import { showLongDay, today } from "../lib/dates";
import { OPEN_STAGES, STAGES } from "../lib/stages";
import { activity, show } from "../test/render";
import { Dashboard } from "./Dashboard";

afterEach(() => vi.useRealTimers());

const nothing = { count: 0, value: 0, expected_revenue: 0 };

const figures = (extra: Partial<DashboardFigures> = {}): DashboardFigures => ({
  today: today(),
  open_deals: { count: 4, value: 90_000, expected_revenue: 41_250 },
  stages: OPEN_STAGES.map((stage) => ({ stage, ...nothing })),
  months: Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}`,
    count: 1,
    value: 5000,
  })),
  funnel: STAGES.slice(0, 5).map((stage) => ({ stage, value: 90_000, percent: 100 })),
  follow_ups: [],
  recent_activity: [],
  ...extra,
});

const followUp = (id: number, due: FollowUp["due"], follow_up_date: string, extra: Partial<FollowUp> = {}) =>
  ({ ...activity(id, extra), due, follow_up_date }) as FollowUp;

async function open(extra: Partial<DashboardFigures> = {}) {
  const shown = show(<Dashboard />, {
    "GET dashboard": { body: figures(extra) },
    "PATCH activities/1": {},
  });
  await screen.findByRole("region", { name: "Open pipeline" });
  return shown;
}

const group = (name: string) => screen.getByRole("region", { name });
const itemsOf = (name: string) => within(group(name)).getAllByRole("listitem");
const timesAsked = () => vi.mocked(fetch).mock.calls.length;

test("says it's loading, then shows today's date and every panel", async () => {
  show(<Dashboard />, { "GET dashboard": { body: figures() } });
  expect(screen.getByRole("status")).toHaveTextContent("Loading the dashboard");
  expect(await screen.findByRole("region", { name: "Open pipeline" })).toHaveTextContent("$41,250");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Dashboard");
  expect(screen.getByText(showLongDay(today()))).toBeVisible();
  for (const name of ["Revenue won", "Deals won", "Sales funnel", "Follow-ups", "Recent activity"])
    expect(group(name)).toBeVisible();
  expect(timesAsked()).toBe(1);
});

test("follow-ups are grouped into overdue and upcoming, with today's labelled", async () => {
  await open({
    follow_ups: [
      followUp(1, "overdue", "2026-12-01"),
      followUp(2, "overdue", "2026-12-20"),
      followUp(3, "today", "2026-12-22"),
      followUp(4, "upcoming", "2027-01-05"),
    ],
  });
  expect(within(group("Overdue")).getByRole("heading")).toHaveTextContent("Overdue2");
  expect(itemsOf("Overdue").map((item) => item.textContent)).toEqual([
    "Entry 1Priya Raman1 Dec 2026",
    "Entry 2Priya Raman20 Dec 2026",
  ]);
  expect(within(group("Upcoming")).getByRole("heading")).toHaveTextContent("Upcoming2");
  expect(itemsOf("Upcoming").map((item) => item.textContent)).toEqual([
    "Entry 3Priya RamanDue today",
    "Entry 4Priya Raman5 Jan 2027",
  ]);
});

test("a group with nothing in it isn't shown", async () => {
  await open({ follow_ups: [followUp(1, "upcoming", "2027-01-05")] });
  expect(group("Upcoming")).toBeVisible();
  expect(screen.queryByRole("region", { name: "Overdue" })).not.toBeInTheDocument();
});

test("entries link to their deal, or to their contact when they have no deal", async () => {
  const onDeal = { deal_id: 4, deal_name: "Rollout" };
  await open({
    follow_ups: [followUp(1, "overdue", "2026-12-01", onDeal), followUp(2, "upcoming", "2027-01-05")],
    recent_activity: [
      activity(3, { ...onDeal, contact_id: null, contact_name: null }),
      activity(4, { contact_id: 9, contact_name: "Hugo Lind" }),
    ],
  });
  const links = (name: string) =>
    within(group(name))
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]);
  expect(links("Follow-ups")).toEqual([
    ["Rollout", "/deals/4"],
    ["Priya Raman", "/contacts/1"],
  ]);
  expect(links("Recent activity")).toEqual([
    ["Rollout", "/deals/4"],
    ["Hugo Lind", "/contacts/9"],
  ]);
});

test("recent activity shows what kind each entry is, who added it and when it happened", async () => {
  const now = new Date();
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0).toISOString();
  await open({
    recent_activity: [
      activity(1, { type: "call", happened_at: at }),
      activity(2, { type: "stage_change", description: "Moved from New to Qualified", happened_at: at }),
    ],
  });
  expect(itemsOf("Recent activity").map((item) => item.textContent)).toEqual([
    "CallEntry 1Priya RamanAdded by Alex RiveraToday, 0:00",
    "StageMoved from New to QualifiedPriya RamanAdded by Alex RiveraToday, 0:00",
  ]);
});

test("empty panels say so", async () => {
  await open();
  expect(within(group("Follow-ups")).getByText("Nothing left to follow up.")).toBeVisible();
  expect(within(group("Recent activity")).getByText("Nothing has happened yet.")).toBeVisible();
});

test("marking a follow-up done saves it and brings the figures up to date", async () => {
  const { user, sent } = await open({ follow_ups: [followUp(1, "overdue", "2026-12-01")] });
  await user.click(screen.getByRole("checkbox", { name: "Done: Entry 1" }));
  expect(await screen.findByText("Follow-up marked done")).toBeInTheDocument();
  expect(sent).toEqual([{ method: "PATCH", path: "activities/1", body: { done: true } }]);
  await waitFor(() => expect(timesAsked()).toBe(3));
});

test("a failure explains itself, and Try again loads the figures", async () => {
  const answers: Parameters<typeof show>[1] = { "GET dashboard": { status: 400 } };
  const { user } = show(<Dashboard />, answers);
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Couldn't load the dashboard");
  expect(alert).toHaveTextContent("Check that Accountable is still running, then try again.");
  answers["GET dashboard"] = { body: figures() };
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("region", { name: "Open pipeline" })).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("left open past midnight, it moves on to the new day's figures", async () => {
  vi.useFakeTimers({
    now: new Date(2026, 11, 31, 23, 59, 45),
    toFake: ["Date", "setInterval", "clearInterval"],
  });
  const answers = { "GET dashboard": { body: figures() } };
  show(<Dashboard />, answers);
  expect(await screen.findByText("$41,250")).toBeVisible();
  expect(screen.getByText("Thursday 31 December")).toBeVisible();
  expect(timesAsked()).toBe(1);

  answers["GET dashboard"] = {
    body: figures({ today: "2027-01-01", open_deals: { count: 1, value: 10_000, expected_revenue: 7500 } }),
  };
  act(() => vi.advanceTimersByTime(30_000));
  expect(screen.getByText("Friday 1 January")).toBeVisible();
  expect(await screen.findByText("$7,500")).toBeVisible();
  expect(timesAsked()).toBe(2);
});
