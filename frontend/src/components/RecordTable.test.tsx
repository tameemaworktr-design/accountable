import { screen, waitFor, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { Organization } from "../api/types";
import type { TableColumn } from "../lib/tables";
import { organization, show } from "../test/render";
import { RecordTable } from "./RecordTable";

const columns: TableColumn<Organization>[] = [
  { id: "industry", header: "Industry", value: (o) => o.industry },
  { id: "deals", header: "Deals", value: (o) => o.deal_count, numeric: true },
];

const organizations = [
  { ...organization(1, "Redfern"), industry: "Retail", deal_count: 10 },
  { ...organization(2, "acme"), industry: null, deal_count: 9 },
  { ...organization(3, "Northwind"), industry: "Energy", deal_count: 100 },
];

function showTable(records = organizations) {
  const onAdd = vi.fn();
  const onEdit = vi.fn();
  const shown = show(
    <RecordTable
      kind="organizations"
      title="Organizations"
      records={records}
      columns={columns}
      onAdd={onAdd}
      onEdit={onEdit}
    />,
    {
      "GET organizations/3/delete-impact": { body: { contacts: 0, deals: 0 } },
      "DELETE organizations/3": {},
    },
  );
  return { ...shown, onAdd, onEdit };
}

const names = () => screen.queryAllByRole("link").map((link) => link.textContent);
const heading = (name: string) => screen.getByRole("columnheader", { name });

test("starts sorted by name, ignoring case, and names link to their pages", () => {
  showTable();
  expect(names()).toEqual(["acme", "Northwind", "Redfern"]);
  expect(heading("Name")).toHaveAttribute("aria-sort", "ascending");
  expect(screen.getByRole("link", { name: "Northwind" })).toHaveAttribute("href", "/organizations/3");
});

test("a heading sorts ascending then descending, with blanks last both times", async () => {
  const { user } = showTable();
  const industry = within(heading("Industry")).getByRole("button");
  await user.click(industry);
  expect(names()).toEqual(["Northwind", "Redfern", "acme"]);
  expect(heading("Industry")).toHaveAttribute("aria-sort", "ascending");
  expect(heading("Name")).not.toHaveAttribute("aria-sort");
  await user.click(industry);
  expect(names()).toEqual(["Redfern", "Northwind", "acme"]);
  expect(heading("Industry")).toHaveAttribute("aria-sort", "descending");
});

test("numbers sort as numbers", async () => {
  const { user } = showTable();
  await user.click(within(heading("Deals")).getByRole("button"));
  expect(names()).toEqual(["acme", "Redfern", "Northwind"]);
});

test("search filters as you type, and the count follows", async () => {
  const { user } = showTable();
  expect(screen.getByRole("status")).toHaveTextContent("3 organizations");
  await user.type(screen.getByRole("searchbox", { name: "Search organizations" }), " RETAIL ");
  expect(names()).toEqual(["Redfern"]);
  expect(screen.getByRole("status")).toHaveTextContent("1 organization");
});

test("a search with no matches says so, and can be cleared", async () => {
  const { user } = showTable();
  await user.type(screen.getByRole("searchbox"), "zebra");
  expect(screen.getByText('No organizations match "zebra".')).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(names()).toHaveLength(3);
});

test("an empty table says so, with nothing to clear", () => {
  showTable([]);
  expect(screen.getByText("No organizations here yet.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
});

test("add and edit hand over to the page", async () => {
  const { user, onAdd, onEdit } = showTable();
  await user.click(screen.getByRole("button", { name: "Add organization" }));
  expect(onAdd).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: "Edit Northwind" }));
  expect(onEdit).toHaveBeenCalledExactlyOnceWith(organizations[2]);
});

test("delete asks about that row's record first", async () => {
  const { user, sent } = showTable();
  await user.click(screen.getByRole("button", { name: "Delete Northwind" }));
  const question = await screen.findByRole("alertdialog", { name: "Delete Northwind?" });
  expect(await within(question).findByText("It has no contacts or deals.")).toBeVisible();
  expect(sent).toEqual([]);
  await user.click(within(question).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(question).not.toBeInTheDocument());
  expect(sent).toEqual([expect.objectContaining({ method: "DELETE", path: "organizations/3" })]);
});
