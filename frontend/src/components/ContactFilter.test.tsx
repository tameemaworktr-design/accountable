import { screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ContactsTable } from "../pages/tables";
import { contact, show } from "../test/render";

const people = [
  contact(1, "Anna Lead", { job_title: "Buyer" }),
  contact(2, "Ben Lead"),
  contact(3, "Cara Qualified", { status: "qualified", job_title: "Buyer" }),
  contact(4, "Dev Customer", { status: "customer", email: "dev@example.com" }),
];

const names = () =>
  screen
    .queryAllByRole("link")
    .map((link) => link.textContent)
    .filter((name) => !name?.includes("@"));

test("shows a count for each status, and works together with search", async () => {
  const { user } = show(<ContactsTable contacts={people} onAdd={vi.fn()} onEdit={vi.fn()} />);
  const filter = within(screen.getByRole("group", { name: "Show contacts by status" }));
  expect(filter.getAllByRole("button").map((button) => button.textContent)).toEqual([
    "All4",
    "Leads2",
    "Qualified1",
    "Customers1",
  ]);
  expect(names()).toHaveLength(4);

  await user.click(filter.getByRole("button", { name: /Leads/ }));
  expect(names()).toEqual(["Anna Lead", "Ben Lead"]);
  expect(filter.getByRole("button", { name: /Leads/ })).toHaveAttribute("aria-pressed", "true");

  await user.type(screen.getByRole("searchbox"), "buyer");
  expect(names()).toEqual(["Anna Lead"]);
  expect(screen.getByText("1 contact")).toBeVisible();

  await user.click(filter.getByRole("button", { name: /Customers/ }));
  expect(screen.getByText('No contacts match "buyer".')).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(names()).toEqual(["Dev Customer"]);

  await user.click(filter.getByRole("button", { name: /All/ }));
  expect(names()).toHaveLength(4);
});
