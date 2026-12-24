import { expect, test } from "vitest";
import type { Deal } from "../api/types";
import { applyMove, columnsOf, openTotals } from "./board";
import type { Stage } from "./stages";

const TODAY = "2026-12-22";

function deal(id: number, stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage,
    value: 1000,
    probability: 40,
    close_date: "2027-02-01",
    position,
    added_by: "Alex Rivera",
    changed_by: "Alex Rivera",
    ...extra,
  };
}

// Proposal holds 1, 2, 3 and Won holds 4
const board = [
  deal(1, "Proposal", 0),
  deal(2, "Proposal", 1),
  deal(3, "Proposal", 2),
  deal(4, "Won", 0, { probability: 100, close_date: "2026-11-05" }),
];

const order = (deals: Deal[], stage: Stage) => {
  const column = columnsOf(deals)[stage];
  expect(column.map((d) => d.position)).toEqual(column.map((_, i) => i));
  return column.map((d) => d.id);
};

test.each([
  [3, 1, [3, 1, 2]],
  [1, 3, [2, 1, 3]],
  [1, null, [2, 3, 1]],
  [2, 3, [1, 2, 3]],
])("moving %s before %s within its column", (id, before, expected) => {
  const after = applyMove(board, { id, stage: "Proposal", before }, TODAY);
  expect(order(after, "Proposal")).toEqual(expected);
  expect(openTotals(after)).toEqual(openTotals(board));
  expect(after.find((d) => d.id === id)).toMatchObject({ probability: 40, close_date: "2027-02-01" });
});

test("moving to another open column changes the probability and the totals", () => {
  const after = applyMove(board, { id: 2, stage: "Negotiation", before: null }, TODAY);
  expect([order(after, "Proposal"), order(after, "Negotiation")]).toEqual([[1, 3], [2]]);
  expect(after.find((d) => d.id === 2)).toMatchObject({ probability: 75, close_date: "2027-02-01" });
  expect(openTotals(after)).toEqual({ count: 3, value: 3000, expected_revenue: 400 + 400 + 750 });
});

test("winning a deal takes it out of the open totals and dates it today", () => {
  const after = applyMove(board, { id: 1, stage: "Won", before: 4 }, TODAY);
  expect(order(after, "Won")).toEqual([1, 4]);
  expect(after.find((d) => d.id === 1)).toMatchObject({ probability: 100, close_date: TODAY });
  expect(openTotals(after)).toEqual({ count: 2, value: 2000, expected_revenue: 800 });
});

test("reopening a deal clears its date", () => {
  const after = applyMove(board, { id: 4, stage: "New", before: null }, TODAY);
  expect(after.find((d) => d.id === 4)).toMatchObject({ probability: 10, close_date: null });
  expect(openTotals(after).count).toBe(4);
});

test("the board from before a move is untouched, so a failed one can be undone", () => {
  const copy = structuredClone(board);
  applyMove(board, { id: 1, stage: "Won", before: 4 }, TODAY);
  expect(board).toEqual(copy);
});

test("cards that haven't moved are the same objects", () => {
  const after = applyMove(board, { id: 3, stage: "Won", before: null }, TODAY);
  for (const id of [1, 2, 4]) expect(after.find((d) => d.id === id)).toBe(board.find((d) => d.id === id));
});
