import { useTable } from "@tanstack/react-table";
import { renderHook } from "@testing-library/react";
import { expect, test } from "vitest";
import { STAGES } from "./stages";
import { features, matches, stageOrder, type TableColumn, toColumnDefs } from "./tables";

function sorted<T extends { id: number }>(data: T[], value: TableColumn<T>["value"], desc: boolean): number[] {
  const columns = toColumnDefs<T>([{ id: "column", header: "Column", value }]);
  const { result } = renderHook(() =>
    useTable({ features, data, columns, initialState: { sorting: [{ id: "column", desc }] } }),
  );
  return result.current.getRowModel().rows.map((row) => row.original.id);
}

test("search ignores case and spaces around it, and matches any part", () => {
  const parts = ["Northwind Trading", null, "(212) 555-0100"];
  for (const search of ["", "north", "WIND TR", " trading ", "555-01"]) expect(matches(parts, search)).toBe(true);
  for (const search of ["south", "null", "northwind 212"]) expect(matches(parts, search)).toBe(false);
});

test.each([
  ["text", ["beta", null, "Alpha", "", "item 10", "item 2"].map((v) => v || null), [3, 1, 6, 5], [5, 6, 1, 3]],
  ["numbers", [900, null, 10_000, null, 0, 48], [5, 6, 1, 3], [3, 1, 6, 5]],
  ["dates", ["2026-12-01", null, "2025-12-31", null, "2027-01-01", "2026-02-01"], [3, 6, 1, 5], [5, 1, 6, 3]],
] as const)("%s sort both ways with blanks last", (_, values, ascending, descending) => {
  const data = values.map((value, i) => ({ id: i + 1, value }));
  expect(sorted(data, (d) => d.value, false)).toEqual([...ascending, 2, 4]);
  expect(sorted(data, (d) => d.value, true)).toEqual([...descending, 2, 4]);
});

test("stages sort in pipeline order", () => {
  const data = [...STAGES].sort().map((stage) => ({ id: STAGES.indexOf(stage), stage }));
  expect(sorted(data, stageOrder, false)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(sorted(data, stageOrder, true)).toEqual([5, 4, 3, 2, 1, 0]);
});
