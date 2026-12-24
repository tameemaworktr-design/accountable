import { screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { setTheme } from "../lib/mode";
import { show } from "../test/render";
import { ALEX, session } from "../test/session";
import { UserMenu } from "./UserMenu";

const trigger = (initials = "AR") => screen.getByRole("button", { name: `${initials}, your menu` });
const theme = (name: string) => screen.getByRole("menuitemradio", { name });

beforeEach(() => setTheme("light"));

async function open() {
  const { user } = show(<UserMenu />);
  await user.click(trigger());
  return user;
}

test("shows the initials, and inside, who is signed in", async () => {
  await open();
  expect(trigger()).toHaveTextContent("AR");
  expect(screen.getByRole("menu")).toHaveTextContent("Alex Rivera");
  expect(screen.getByRole("menu")).toHaveTextContent("alex@example.com");
});

test("someone with no name sees their email once", async () => {
  session.person = { ...ALEX, name: "sam@example.com", email: "sam@example.com", initials: "SA" };
  const { user } = show(<UserMenu />);
  await user.click(trigger("SA"));
  expect(screen.getAllByText("sam@example.com")).toHaveLength(1);
});

test("offers three themes with the current one marked, and changes to the one chosen", async () => {
  const user = await open();
  expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual(["Light", "Dark", "System"]);
  expect(theme("Light")).toBeChecked();
  await user.click(theme("Dark"));
  expect(document.documentElement.dataset.mode).toBe("dark");
  await user.click(trigger());
  expect(theme("Dark")).toBeChecked();
  expect(theme("Light")).not.toBeChecked();
});

test("works by keyboard, and Escape gives focus back to the initials", async () => {
  const { user } = show(<UserMenu />);
  await user.tab();
  await user.keyboard("{Enter}");
  expect(theme("Light")).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(theme("Dark")).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  await waitFor(() => expect(trigger()).toHaveFocus());
});

test("signs out", async () => {
  const user = await open();
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(session.signOut).toHaveBeenCalledOnce();
});

test("says so when signing out fails", async () => {
  session.signOut.mockRejectedValue(new Error("Failed to fetch"));
  const user = await open();
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  expect(await screen.findByText(/Couldn't sign you out/)).toBeVisible();
});
