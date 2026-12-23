import { screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { contact, deal, organization, show } from "../test/render";
import { Contacts, Deals, Organizations } from "./tables";

type Answers = NonNullable<Parameters<typeof show>[1]>;

const northwind = {
  ...organization(1, "Northwind"),
  industry: "Energy",
  website: "https://www.northwind.example.com/",
  contact_count: 4,
  deal_count: 2,
  open_deal_value: 48000,
};
const redfern = organization(2, "Redfern");

const priya = contact(5, "Priya", {
  job_title: "Buyer",
  organization_id: 1,
  organization_name: "Northwind",
  status: "customer",
  email: "priya@example.com",
  phone: "555 0100",
});
const hugo = contact(6, "Hugo", { status: "qualified" });
const anna = contact(8, "Anna");

const rollout = deal({
  organization_id: 1,
  organization_name: "Northwind",
  contact_id: 5,
  contact_name: "Priya",
  close_date: "2020-01-05",
});
const refit = deal({ id: 9, name: "Refit", stage: "Won", value: null, probability: 100, close_date: "2020-02-06" });
const survey = deal({ id: 10, name: "Survey", stage: "New", value: 900, probability: 10, close_date: null });

async function open(page: ReactNode, extra: Answers = {}) {
  const answers: Answers = {
    "GET organizations": { body: [northwind, redfern] },
    "GET contacts": { body: [priya, hugo, anna] },
    "GET deals": { body: [rollout, refit, survey] },
    ...extra,
  };
  const shown = show(page, answers);
  await screen.findByRole("table");
  return { ...shown, answers };
}

const rows = () => screen.getAllByRole("row").slice(1);
const cellsOf = (row: HTMLElement) =>
  within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
const names = () => rows().map((row) => cellsOf(row)[0]);
const rowOf = (name: string) => rows().find((row) => cellsOf(row)[0] === name)!;
const sortBy = (heading: string) => screen.getByRole("button", { name: heading });
const noDialog = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

test("organizations show their counts, open value and a short website link", async () => {
  await open(<Organizations />);
  expect(cellsOf(rowOf("Northwind"))).toEqual([
    "Northwind",
    "Energy",
    "northwind.example.com",
    "4",
    "2",
    "$48,000",
    "",
  ]);
  expect(screen.getByRole("link", { name: "northwind.example.com" })).toHaveAttribute("href", northwind.website);
  expect(cellsOf(rowOf("Redfern"))).toEqual(["Redfern", "", "", "0", "0", "$0", ""]);
});

test("an organization can be added from its table", async () => {
  const { user, sent, answers } = await open(<Organizations />, {
    "POST organizations": { status: 201, body: organization(3, "Acme") },
  });
  await user.click(screen.getByRole("button", { name: "Add organization" }));
  await user.type(await screen.findByLabelText(/^Name/), "Acme");
  answers["GET organizations"] = { body: [northwind, redfern, organization(3, "Acme")] };
  await user.click(screen.getByRole("button", { name: "Save organization" }));
  await noDialog();
  expect(names()).toEqual(["Acme", "Northwind", "Redfern"]);
  expect(sent).toEqual([{ method: "POST", path: "organizations", body: { name: "Acme" } }]);
});

test("an organization can be edited from its row", async () => {
  const { user, sent } = await open(<Organizations />, { "PATCH organizations/1": { body: northwind } });
  await user.click(screen.getByRole("button", { name: "Edit Northwind" }));
  const industry = await screen.findByLabelText("Industry");
  expect(industry).toHaveValue("Energy");
  await user.clear(industry);
  await user.type(industry, "Retail");
  await user.click(screen.getByRole("button", { name: "Save organization" }));
  await noDialog();
  expect(sent).toEqual([{ method: "PATCH", path: "organizations/1", body: { industry: "Retail" } }]);
});

test("a deleted organization leaves the table", async () => {
  const { user, answers } = await open(<Organizations />, {
    "GET organizations/2/delete-impact": { body: { contacts: 0, deals: 0 } },
    "DELETE organizations/2": {},
  });
  await user.click(screen.getByRole("button", { name: "Delete Redfern" }));
  await screen.findByText("It has no contacts or deals.");
  answers["GET organizations"] = { body: [northwind] };
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(names()).toEqual(["Northwind"]);
  expect(screen.getByText("Organization deleted")).toBeInTheDocument();
});

test("contacts show their details, with links to the organization and email", async () => {
  await open(<Contacts />);
  expect(cellsOf(rowOf("Priya"))).toEqual([
    "Priya",
    "Buyer",
    "Northwind",
    "Customer",
    "priya@example.com",
    "555 0100",
    "",
  ]);
  expect(screen.getByRole("link", { name: "Northwind" })).toHaveAttribute("href", "/organizations/1");
  expect(screen.getByRole("link", { name: "priya@example.com" })).toHaveAttribute("href", "mailto:priya@example.com");
});

test("contacts sort by status as lead, qualified, customer", async () => {
  const { user } = await open(<Contacts />);
  await user.click(sortBy("Status"));
  expect(names()).toEqual(["Anna", "Hugo", "Priya"]);
  await user.click(sortBy("Status"));
  expect(names()).toEqual(["Priya", "Hugo", "Anna"]);
});

test("a new contact is a lead unless changed", async () => {
  const { user, sent } = await open(<Contacts />, { "POST contacts": { status: 201, body: anna } });
  await user.click(screen.getByRole("button", { name: "Add contact" }));
  await user.type(await screen.findByLabelText(/^Name/), "Ravi");
  await user.click(screen.getByRole("button", { name: "Save contact" }));
  await noDialog();
  expect(sent).toEqual([{ method: "POST", path: "contacts", body: { name: "Ravi", status: "lead" } }]);
});

test("a contact can be edited from its row", async () => {
  const { user, sent } = await open(<Contacts />, { "PATCH contacts/5": { body: priya } });
  await user.click(screen.getByRole("button", { name: "Edit Priya" }));
  await user.selectOptions(await screen.findByLabelText("Organization"), "No organization");
  await user.click(screen.getByRole("button", { name: "Save contact" }));
  await noDialog();
  expect(sent).toEqual([{ method: "PATCH", path: "contacts/5", body: { organization_id: null } }]);
});

test("deals show their details, with Late only on open ones past their date", async () => {
  await open(<Deals />);
  expect(cellsOf(rowOf("Rollout"))).toEqual([
    "Rollout",
    "Northwind",
    "Priya",
    "Proposal",
    "$48,000",
    "65%",
    "Late5 Jan 2020",
    "",
  ]);
  expect(cellsOf(rowOf("Refit"))).toEqual(["Refit", "", "", "Won", "", "100%", "6 Feb 2020", ""]);
  expect(screen.getByRole("link", { name: "Priya" })).toHaveAttribute("href", "/contacts/5");
});

test.each([
  ["Stage", ["Survey", "Rollout", "Refit"], ["Refit", "Rollout", "Survey"]],
  ["Value, US$", ["Survey", "Rollout", "Refit"], ["Rollout", "Survey", "Refit"]],
  ["Organization", ["Rollout", "Refit", "Survey"], ["Rollout", "Refit", "Survey"]],
  ["Main contact", ["Rollout", "Refit", "Survey"], ["Rollout", "Refit", "Survey"]],
  ["Probability", ["Survey", "Rollout", "Refit"], ["Refit", "Rollout", "Survey"]],
  ["Close date", ["Rollout", "Refit", "Survey"], ["Refit", "Rollout", "Survey"]],
])("deals sort by %s, with blanks last", async (heading, ascending, descending) => {
  const { user } = await open(<Deals />);
  await user.click(sortBy(heading));
  expect(names()).toEqual(ascending);
  await user.click(sortBy(heading));
  expect(names()).toEqual(descending);
});

test("deals can be found by their main contact", async () => {
  const { user } = await open(<Deals />);
  await user.type(screen.getByRole("searchbox", { name: "Search deals" }), "priya");
  expect(names()).toEqual(["Rollout"]);
});

test("a deal can be added and edited from the table", async () => {
  const { user, sent } = await open(<Deals />, {
    "POST deals": { status: 201, body: survey },
    "PATCH deals/9": { body: refit },
  });
  await user.click(screen.getByRole("button", { name: "Add deal" }));
  await user.type(await screen.findByLabelText(/^Name/), "Upgrade");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await noDialog();
  await user.click(screen.getByRole("button", { name: "Edit Refit" }));
  await user.type(await screen.findByLabelText("Value, US dollars"), "500");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await noDialog();
  expect(sent).toEqual([
    { method: "POST", path: "deals", body: { name: "Upgrade", stage: "New", probability: 10 } },
    { method: "PATCH", path: "deals/9", body: { value: 500 } },
  ]);
});
