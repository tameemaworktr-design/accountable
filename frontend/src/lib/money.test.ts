import { expect, test } from "vitest";
import examples from "../../../backend/tests/expected_revenue_examples.json";
import { expectedRevenue, totalsOf } from "./money";

test.each(examples)("$value at $probability% is expected to bring in $expected", ({ value, probability, expected }) => {
  expect(expectedRevenue(value, probability)).toBe(expected);
});

test("each deal is rounded before adding", () => {
  const deal = { value: 1005, probability: 10 };
  expect(totalsOf([deal, deal, { value: null, probability: 10 }])).toEqual({
    count: 3,
    value: 2010,
    expected_revenue: 202,
  });
  expect(totalsOf([])).toEqual({ count: 0, value: 0, expected_revenue: 0 });
});
