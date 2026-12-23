import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  dueState,
  fromLocalInput,
  isLate,
  showDate,
  showLongDay,
  showMoment,
  showMonthYear,
  today,
  toLocalInput,
  useToday,
} from "./dates";

const TODAY = "2026-12-22";

afterEach(() => vi.useRealTimers());

test("dates are written day, month, year", () => {
  expect(showDate("2026-12-22")).toBe("22 Dec 2026");
  expect(showDate("2027-01-01")).toBe("1 Jan 2027");
  expect(showMonthYear("2026-02")).toBe("Feb 2026");
  expect(showLongDay("2026-12-22")).toBe("Tuesday 22 December");
});

test.each([
  ["2026-12-21", true],
  ["2026-12-22", false],
  ["2026-12-23", false],
  [null, false],
])("an open deal expected to close on %s is late: %s", (close_date, late) => {
  expect(isLate({ stage: "Proposal", close_date }, TODAY)).toBe(late);
  expect(isLate({ stage: "Won", close_date }, TODAY)).toBe(false);
  expect(isLate({ stage: "Lost", close_date }, TODAY)).toBe(false);
});

test("follow-ups are overdue, due today or upcoming", () => {
  expect(["2026-12-21", "2026-12-22", "2026-12-23"].map((date) => dueState(date, TODAY))).toEqual([
    "overdue",
    "today",
    "upcoming",
  ]);
  expect(dueState("2026-12-31", "2027-01-01")).toBe("overdue");
});

describe("moments", () => {
  const now = new Date(2027, 0, 1, 10, 0);
  const at = (...parts: [number, number, number, number, number]) => showMoment(new Date(...parts).toISOString(), now);

  test("are shown in local time, by how long ago they were", () => {
    expect(at(2027, 0, 1, 0, 0)).toBe("Today, 0:00");
    expect(at(2026, 11, 31, 23, 59)).toBe("Yesterday, 23:59");
    expect(at(2026, 11, 30, 9, 5)).toBe("30 Dec 2026, 9:05");
    expect(showMoment(new Date(2026, 11, 18, 14, 30).toISOString(), new Date(2026, 11, 22))).toBe("18 Dec, 14:30");
  });

  test("survive a trip through a date and time box", () => {
    const local = toLocalInput(new Date(2026, 11, 22, 9, 40, 30));
    expect(local).toBe("2026-12-22T09:40");
    expect(toLocalInput(fromLocalInput(local))).toBe(local);
  });
});

test("today is the local date, and moves on at midnight on a page left open", () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59, 45) });
  const { result } = renderHook(useToday);
  expect(result.current).toBe("2026-12-31");
  act(() => vi.advanceTimersByTime(30_000));
  expect(result.current).toBe("2027-01-01");
  expect(today()).toBe("2027-01-01");
});
