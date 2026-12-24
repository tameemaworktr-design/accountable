import { expect, test } from "vitest";
import { contact, deal, organization } from "../test/render";
import { findRecords, type Searchable } from "./search";

const records: Searchable = {
  organizations: [organization(1, "Northwind Trading"), organization(2, "Fennel and Co")],
  contacts: [
    contact(5, "Priya Raman", { organization_name: "Northwind Trading" }),
    contact(6, "Élodie North"),
    contact(7, "Omar Norris"),
  ],
  deals: [deal({ id: 7, name: "Winter rollout", organization_name: "Fennel and Co" }), deal({ id: 8, name: "Refit" })],
};
const names = (search: string, from = records) =>
  findRecords(from, search).map(({ title, results }) => [title, ...results.map(({ name }) => name)]);

test.each([
  ["part of a name", "wind", [["Organizations", "Northwind Trading"]]],
  ["another case", "NORTHWIND", [["Organizations", "Northwind Trading"]]],
  ["an accent in another case", "éLODIE", [["Contacts", "Élodie North"]]],
  ["spaces around the text", "  priya ", [["Contacts", "Priya Raman"]]],
  ["a space inside it", "winter roll", [["Deals", "Winter rollout"]]],
  ["nothing that matches", "zebra", []],
  ["nothing typed", "   ", []],
  ["characters that mean something to a database", "%", []],
])("%s", (_, search, expected) => {
  expect(names(search)).toEqual(expected);
});

test("looks in all three kinds, always in the same order", () => {
  expect(names("r").map(([title]) => title)).toEqual(["Organizations", "Contacts", "Deals"]);
});

test("looks only in names, and shows the organization to tell records apart", () => {
  expect(names("fennel")).toEqual([["Organizations", "Fennel and Co"]]);
  expect(findRecords(records, "winter")[0]!.results).toEqual([
    { address: "/deals/7", name: "Winter rollout", organization: "Fennel and Co" },
  ]);
});

test("names that start with the text come first, then the rest in order", () => {
  const organizations = ["The North", "Northwind", "Big North", "north star"].map((name, i) => organization(i, name));
  expect(names("north", { ...records, organizations })[0]).toEqual([
    "Organizations",
    "north star",
    "Northwind",
    "Big North",
    "The North",
  ]);
});

test("shows the first six of a kind and counts the rest", () => {
  const deals = Array.from({ length: 9 }, (_, i) => deal({ id: i, name: `Deal ${i + 1}` }));
  const [group] = findRecords({ ...records, deals }, "deal");
  expect(group!.results.map(({ name }) => name)).toEqual(["Deal 1", "Deal 2", "Deal 3", "Deal 4", "Deal 5", "Deal 6"]);
  expect(group!.more).toBe(3);
});
