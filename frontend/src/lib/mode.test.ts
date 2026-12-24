import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Theme } from "./mode";

/** The computer's own setting, which a test can change while the page is open. */
let device: EventTarget & { matches: boolean };

function setDevice(dark: boolean) {
  device.matches = dark;
  device.dispatchEvent(new Event("change"));
}

/** The module reads the saved choice once, as the page loads. */
async function load(saved?: string) {
  if (saved) localStorage.setItem("accountable-mode", saved);
  vi.resetModules();
  return import("./mode");
}

const isDark = () => document.documentElement.dataset.mode === "dark";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.mode;
  device = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => device);
});
afterEach(() => vi.restoreAllMocks());

test.each([undefined, "purple"])("starts light with %s saved, even on a dark computer", async (saved) => {
  device.matches = true;
  const { currentTheme } = await load(saved);
  expect(currentTheme()).toBe("light");
});

test.each<Theme>(["light", "dark", "system"])("%s is used straight away and remembered", async (theme) => {
  device.matches = true;
  const { currentTheme, setTheme } = await load();
  setTheme(theme);
  expect(currentTheme()).toBe(theme);
  expect(isDark()).toBe(theme !== "light");
  expect((await load()).currentTheme()).toBe(theme);
});

test.each<Theme>(["light", "dark"])("a choice of %s from before there was a menu still counts", async (saved) => {
  expect((await load(saved)).currentTheme()).toBe(saved);
});

test("System follows the device while the page is open", async () => {
  const { setTheme } = await load();
  setTheme("system");
  expect(isDark()).toBe(false);
  setDevice(true);
  expect(isDark()).toBe(true);
  setDevice(false);
  expect(isDark()).toBe(false);
});

test("Light and Dark take no notice of the device", async () => {
  const { setTheme } = await load();
  setTheme("dark");
  setDevice(true);
  setDevice(false);
  expect(isDark()).toBe(true);
  setTheme("light");
  setDevice(true);
  expect(isDark()).toBe(false);
});

test("still switches when the browser blocks storage", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Blocked", "SecurityError");
  });
  const { currentTheme, setTheme } = await load();
  expect(currentTheme()).toBe("light");
  setTheme("dark");
  expect(isDark()).toBe(true);
});
