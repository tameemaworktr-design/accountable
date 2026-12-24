import { beforeEach, expect, test, vi } from "vitest";
import { isDark, setDark } from "./mode";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.mode;
});

/** Runs the script that index.html loads before the app. */
async function openPage() {
  vi.resetModules();
  delete document.documentElement.dataset.mode;
  // @ts-expect-error A plain script, so it has no types
  await import("../../public/mode.js");
}

test("starts light when nothing is saved", async () => {
  await openPage();
  expect(isDark()).toBe(false);
});

test("switches both ways, and the next page opens in the saved mode", async () => {
  setDark(true);
  expect(isDark()).toBe(true);
  await openPage();
  expect(isDark()).toBe(true);

  setDark(false);
  expect(isDark()).toBe(false);
  await openPage();
  expect(isDark()).toBe(false);
});

test("still switches when the browser blocks storage", async () => {
  const blocked = () => {
    throw new DOMException("Blocked", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  setDark(true);
  expect(isDark()).toBe(true);
  await openPage();
  expect(isDark()).toBe(false);
});
