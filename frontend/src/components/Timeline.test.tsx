import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { activity, show } from "../test/render";
import { Timeline } from "./Timeline";

const entries = [
  activity(1, { description: "Oldest", happened_at: "2026-12-01T09:00:00Z" }),
  activity(2, { description: "Newest", happened_at: "2026-12-20T09:00:00Z", type: "call" }),
  activity(3, { description: "Moved from New to Qualified", happened_at: "2026-12-10T09:00:00Z", type: "stage_change", deal_id: 4, deal_name: "Rollout" }),
  activity(4, { description: "About an old deal", happened_at: "2026-12-05T09:00:00Z", deleted_deal_name: "Gone deal" }),
];

test("is newest first, by when things happened", () => {
  show(<Timeline entries={entries} of={{ contact_id: 1 }} />);
  const shown = screen.getAllByRole("listitem").map((item) => item.querySelector("p")?.textContent);
  expect(shown).toEqual(["Newest", "Moved from New to Qualified", "About an old deal", "Oldest"]);
});

test("stage changes can't be edited or deleted, and everything else can", () => {
  show(<Timeline entries={entries} of={{ contact_id: 1 }} />);
  for (const item of screen.getAllByRole("listitem")) {
    const buttons = within(item).queryAllByRole("button").map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
    expect(buttons).toEqual(item.textContent?.includes("Moved from") ? [] : ["Edit", "Delete"]);
  }
});

test("a contact's timeline links to deals, and names deleted ones", () => {
  show(<Timeline entries={entries} of={{ contact_id: 1 }} />);
  expect(screen.getByRole("link", { name: "Rollout" })).toHaveAttribute("href", "/deals/4");
  expect(screen.getByText("Gone deal (deleted deal)")).toBeVisible();
});

test("overdue follow-ups say so until they're done", () => {
  const overdue = { follow_up_date: "2020-01-05" };
  show(<Timeline entries={[activity(1, overdue), activity(2, { ...overdue, done: true })]} of={{ contact_id: 1 }} />);
  expect(screen.getAllByText("Overdue")).toHaveLength(1);
  expect(screen.getByRole("checkbox", { name: "Done: Entry 1" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Done: Entry 2" })).toBeChecked();
});

test("an empty timeline says so", () => {
  show(<Timeline entries={[]} of={{ deal_id: 1 }} />);
  expect(screen.getByText("Nothing has been logged yet.")).toBeVisible();
});
