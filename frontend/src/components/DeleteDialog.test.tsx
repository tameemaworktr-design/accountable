import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { show } from "../test/render";
import { DeleteDialog, effects } from "./DeleteDialog";

test.each([
  [4, 2, "Its 4 contacts and 2 deals will be kept, with no organization."],
  [1, 1, "Its 1 contact and 1 deal will be kept, with no organization."],
  [0, 3, "Its 3 deals will be kept, with no organization."],
  [0, 0, "It has no contacts or deals."],
])("an organization with %i contacts and %i deals", (contacts, deals, question) => {
  expect(effects("organizations", { contacts, deals })).toEqual([question]);
});

test("a contact's deals and activities", () => {
  expect(effects("contacts", { deals: 2, activities_kept: 3, activities_deleted: 1 })).toEqual([
    "Their 2 deals will be kept, with no main contact.",
    "3 timeline entries that are also on a deal's timeline will be kept.",
    "1 timeline entry will be deleted.",
  ]);
  expect(effects("contacts", { deals: 0, activities_kept: 0, activities_deleted: 0 })).toEqual([
    "They aren't the main contact for any deals.",
  ]);
});

test("a deal's activities", () => {
  expect(effects("deals", { activities_kept: 1, activities_deleted: 0 })).toEqual([
    "Its organization and main contact aren't affected.",
    "1 timeline entry that is also on a contact's timeline will be kept.",
  ]);
});

test("the question names the record, and only deletes when told to", async () => {
  const onClose = vi.fn();
  const { user, sent } = show(
    <DeleteDialog kind="organizations" record={{ id: 3, name: "Northwind Trading" }} onClose={onClose} />,
    {
      "GET organizations/3/delete-impact": { body: { contacts: 4, deals: 2 } },
      "DELETE organizations/3": {},
    },
  );
  expect(await screen.findByRole("alertdialog", { name: "Delete Northwind Trading?" })).toBeVisible();
  expect(await screen.findByText("Its 4 contacts and 2 deals will be kept, with no organization.")).toBeVisible();
  expect(sent).toEqual([]);
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual(["DELETE organizations/3"]);
});

test("cancel deletes nothing", async () => {
  const onClose = vi.fn();
  const { user, sent } = show(<DeleteDialog kind="deals" record={{ id: 3, name: "Rollout" }} onClose={onClose} />, {
    "GET deals/3/delete-impact": { body: { activities_kept: 0, activities_deleted: 0 } },
  });
  await user.click(await screen.findByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalled();
  expect(sent).toEqual([]);
});
