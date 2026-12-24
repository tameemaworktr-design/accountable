import { screen } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { isDark, setDark } from "../lib/mode";
import { show } from "../test/render";
import { ModeToggle } from "./ModeToggle";

beforeEach(() => setDark(false));

test("a click turns dark mode on, and another turns it off", async () => {
  const { user } = show(<ModeToggle />);
  const toggle = screen.getByRole("button", { name: "Dark mode", pressed: false });
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(isDark()).toBe(true);
  await user.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(isDark()).toBe(false);
});

test("it works by keyboard", async () => {
  const { user } = show(<ModeToggle />);
  await user.tab();
  expect(screen.getByRole("button", { name: "Dark mode" })).toHaveFocus();
  await user.keyboard(" ");
  expect(isDark()).toBe(true);
  await user.keyboard("{Enter}");
  expect(isDark()).toBe(false);
});

test("it shows that dark mode is already on", () => {
  setDark(true);
  show(<ModeToggle />);
  expect(screen.getByRole("button", { name: "Dark mode", pressed: true })).toBeVisible();
});
