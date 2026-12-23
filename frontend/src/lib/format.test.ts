import { expect, test } from "vitest";
import { count, money, shortMoney } from "./format";

test("money has a dollar sign and commas", () => {
  expect([0, 950, 48000, 1_000_000_000].map(money)).toEqual(["$0", "$950", "$48,000", "$1,000,000,000"]);
});

test("axis values are shortened", () => {
  expect([0, 500, 1000, 1500, 120_000, 1_000_000, 2_500_000, 3_000_000_000].map(shortMoney)).toEqual([
    "$0",
    "$500",
    "$1K",
    "$1.5K",
    "$120K",
    "$1M",
    "$2.5M",
    "$3B",
  ]);
});

test("counts read naturally", () => {
  expect([count(0, "deal"), count(1, "deal"), count(1200, "deal")]).toEqual(["no deals", "1 deal", "1,200 deals"]);
  expect(count(2, "entry", "entries")).toBe("2 entries");
});
