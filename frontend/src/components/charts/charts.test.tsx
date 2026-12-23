import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import type { DashboardFigures, FunnelStep, MonthWon } from "../../api/types";
import { show } from "../../test/render";
import { LeadPanel } from "./LeadPanel";
import { DealsWon, RevenueWon } from "./MonthCharts";
import { SalesFunnel } from "./SalesFunnel";

// jsdom has no layout, and Recharts draws nothing until it knows its size
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(340);
});

const monthsWon = (...latest: [count: number, value: number][]): MonthWon[] =>
  Array.from({ length: 12 }, (_, i) => {
    const [count, value] = latest[i - (12 - latest.length)] ?? [0, 0];
    return { month: `2026-${String(i + 1).padStart(2, "0")}`, count, value };
  });

const steps: FunnelStep[] = [
  { stage: "New", value: 200_000, percent: 100 },
  { stage: "Qualified", value: 150_000, percent: 75 },
  { stage: "Proposal", value: 100_000, percent: 50 },
  { stage: "Negotiation", value: 60_000, percent: 30 },
  { stage: "Won", value: 25_000, percent: 13 },
];

const rowsOf = (table: HTMLElement) =>
  within(table)
    .getAllByRole("row")
    .map((row) => [...row.children].map((cell) => cell.textContent));

const months = monthsWon([2, 48_000], [3, 74_000]);

test.each<[string, ReactNode, string[], string[], number]>([
  ["Revenue won", <RevenueWon months={months} />, ["Month", "Revenue"], ["Dec 2026", "$74,000"], 13],
  ["Deals won", <DealsWon months={months} />, ["Month", "Deals"], ["Dec 2026", "3"], 13],
  ["Sales funnel", <SalesFunnel steps={steps} />, ["Stage", "Value", "Share of first"], ["Won", "$25,000", "13%"], 6],
])("%s can be viewed as a table and back", async (title, chart, heads, last, length) => {
  const { user } = show(chart);
  expect(screen.getByRole("region", { name: title })).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: `View ${title} as table` }));
  const rows = rowsOf(screen.getByRole("table", { name: new RegExp(`^${title}`) }));
  expect(rows).toHaveLength(length);
  expect(rows[0]).toEqual(heads);
  expect(rows.at(-1)).toEqual(last);

  await user.click(screen.getByRole("button", { name: `View ${title} as chart` }));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: `View ${title} as table` })).toBeVisible();
});

test("months with nothing won are zeros in the table", async () => {
  const { user } = show(
    <>
      <RevenueWon months={monthsWon()} />
      <DealsWon months={monthsWon()} />
    </>,
  );
  await user.click(screen.getByRole("button", { name: "View Revenue won as table" }));
  await user.click(screen.getByRole("button", { name: "View Deals won as table" }));
  const [revenue, deals] = screen.getAllByRole("table").map((table) => rowsOf(table).slice(1));
  expect(revenue?.map(([, figure]) => figure)).toEqual(Array(12).fill("$0"));
  expect(deals?.map(([, figure]) => figure)).toEqual(Array(12).fill("0"));
});

test.each([
  ["rising", monthsWon([2, 48_000], [3, 74_000]), "$74,000"],
  ["falling", monthsWon([3, 74_000], [2, 48_000]), "$48,000"],
  ["empty", monthsWon(), "$0"],
])("when revenue is %s, only the current month's point is labelled", (_, won, label) => {
  show(<RevenueWon months={won} />);
  const chart = screen.getByRole("region", { name: "Revenue won" });
  expect(within(chart).getAllByText(label).length).toBeGreaterThan(0);
  expect(within(chart).queryByText(label === "$48,000" ? "$74,000" : "$48,000")).not.toBeInTheDocument();
});

test("every bar has its number of deals above it", () => {
  show(<DealsWon months={monthsWon([2, 48_000], [3, 74_000])} />);
  const chart = screen.getByRole("region", { name: "Deals won" });
  expect(within(chart).getByText("2")).toBeInTheDocument();
  expect(within(chart).getByText("3")).toBeInTheDocument();
  expect(within(chart).getByText("Dec")).toBeInTheDocument();
});

test.each([
  ["Revenue won", <RevenueWon months={months} />, "$0Jan 2026", "$48,000Nov 2026"],
  ["Deals won", <DealsWon months={months} />, "no dealsJan 2026", "2 dealsNov 2026"],
])("the arrow keys show exact figures on %s", async (title, chart, first, later) => {
  const { user } = show(chart);
  const region = screen.getByRole("region", { name: title });
  const drawing = within(region).getByRole("application");
  const tip = () => region.querySelector(".recharts-tooltip-wrapper");
  act(() => drawing.focus());
  expect(tip()).toHaveTextContent(first);
  await user.keyboard("{ArrowRight>10/}");
  expect(tip()).toHaveTextContent(later);
});

test("every funnel step is written with its value and share", () => {
  show(<SalesFunnel steps={steps} />);
  expect(screen.getAllByRole("listitem").map((step) => step.textContent)).toEqual([
    "New$200,000100%",
    "Qualified$150,00075%",
    "Proposal$100,00050%",
    "Negotiation$60,00030%",
    "Won$25,00013%",
  ]);
});

test("pointing at a funnel step shows its exact figures", () => {
  show(<SalesFunnel steps={steps} />);
  const drawn = document.querySelectorAll(".recharts-funnel-trapezoid");
  expect(drawn).toHaveLength(5);
  fireEvent.mouseOver(drawn[1]!);
  expect(screen.getByText("Qualified, 75% of the first step")).toBeInTheDocument();
});

test("a funnel with no value says so", () => {
  show(<SalesFunnel steps={steps.map(({ stage }) => ({ stage, value: 0, percent: 0 }))} />);
  expect(screen.getByText("No deals have a value yet.")).toBeVisible();
  expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
});

const openPipeline = {
  open_deals: { count: 30, value: 986_000, expected_revenue: 412_300 },
  stages: [
    { stage: "New", count: 9, value: 200_000, expected_revenue: 20_000 },
    { stage: "Qualified", count: 8, value: 286_000, expected_revenue: 71_500 },
    { stage: "Proposal", count: 7, value: 500_000, expected_revenue: 320_800 },
    { stage: "Negotiation", count: 0, value: 0, expected_revenue: 0 },
  ],
  months,
} as DashboardFigures;

test("the lead panel shows the open pipeline and what was won this month", () => {
  show(<LeadPanel figures={openPipeline} />);
  const panel = screen.getByRole("region", { name: "Open pipeline" });
  const figure = (name: string) => within(panel).getByRole("heading", { name }).parentElement;
  expect(figure("Expected revenue, US dollars")).toHaveTextContent("$412,300");
  expect(figure("Pipeline value")).toHaveTextContent("$986,00030 open deals");
  expect(figure("Won this month")).toHaveTextContent("$74,0003 deals");
});

test("each stage has its value and expected revenue, and opens the board", () => {
  show(<LeadPanel figures={openPipeline} />);
  const stages = screen.getAllByRole("link");
  expect(stages.map((stage) => stage.textContent)).toEqual([
    "New$200,000$20,000 expected",
    "Qualified$286,000$71,500 expected",
    "Proposal$500,000$320,800 expected",
    "Negotiation$0$0 expected",
  ]);
  for (const stage of stages) expect(stage).toHaveAttribute("href", "/pipeline");
});

test("the lead panel reads naturally with no deals", () => {
  const nothing = { count: 0, value: 0, expected_revenue: 0 };
  const stages = openPipeline.stages.map(({ stage }) => ({ stage, ...nothing }));
  show(<LeadPanel figures={{ ...openPipeline, open_deals: nothing, stages, months: monthsWon() }} />);
  const panel = screen.getByRole("region", { name: "Open pipeline" });
  expect(panel).toHaveTextContent("Pipeline value$0no open deals");
  expect(panel).toHaveTextContent("Won this month$0no deals");
});
