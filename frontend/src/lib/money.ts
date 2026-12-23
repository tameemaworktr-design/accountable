import type { Deal, Totals } from "../api/types";

/** Rounded to the nearest dollar with whole numbers, the same way as the backend. */
export const expectedRevenue = (value: number | null, probability: number) =>
  Math.floor(((value ?? 0) * probability + 50) / 100);

export function totalsOf(deals: Pick<Deal, "value" | "probability">[]): Totals {
  const totals: Totals = { count: deals.length, value: 0, expected_revenue: 0 };
  for (const deal of deals) {
    totals.value += deal.value ?? 0;
    totals.expected_revenue += expectedRevenue(deal.value, deal.probability);
  }
  return totals;
}
