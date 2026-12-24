import { screen, waitFor, within } from "@testing-library/react";
import { Navigate, Route, Routes } from "react-router";
import { expect, test } from "vitest";
import { activity, contact, deal, organization, show } from "../test/render";
import { ContactPage, DealPage, OrganizationPage } from "./records";
import { Contacts, Deals, Organizations } from "./tables";

type Answers = NonNullable<Parameters<typeof show>[1]>;

const northwind = {
  ...organization(1, "Northwind"),
  industry: "Energy",
  website: "https://northwind.example.com",
  open_deal_value: 48000,
};
const priya = contact(5, "Priya", {
  job_title: "Buyer",
  organization_id: 1,
  organization_name: "Northwind",
  status: "customer",
  email: "priya@example.com",
  phone: "555 0100",
});
const anna = contact(6, "Anna", { organization_id: 1, organization_name: "Northwind" });
const stranger = contact(8, "Stranger");
const linked = { organization_id: 1, organization_name: "Northwind", contact_id: 5, contact_name: "Priya" };
const rollout = deal({ ...linked, close_date: "2020-01-05" });
const expansion = deal({ ...linked, id: 9, name: "Expansion", stage: "Won", value: null, close_date: "2020-02-06" });
const unrelated = deal({ id: 10, name: "Unrelated" });

function open(address: string, extra: Answers = {}) {
  const answers: Answers = {
    "GET organizations": { body: [northwind, organization(2, "Redfern")] },
    "GET organizations/1": { body: northwind },
    "GET contacts": { body: [priya, anna, stranger] },
    "GET contacts/5": { body: priya },
    "GET deals": { body: [rollout, expansion, unrelated] },
    "GET deals/7": { body: rollout },
    "GET activities?contact_id=5": { body: [activity(1, { description: "Called about terms" })] },
    "GET activities?deal_id=7": { body: [activity(2, { description: "Sent the quote", deal_id: 7 })] },
    ...extra,
  };
  const shown = show(
    <Routes>
      <Route path="/" element={<Navigate to={address} replace />} />
      <Route path="/organizations" element={<Organizations />} />
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/contacts" element={<Contacts />} />
      <Route path="/contacts/:id" element={<ContactPage />} />
      <Route path="/deals" element={<Deals />} />
      <Route path="/deals/:id" element={<DealPage />} />
    </Routes>,
    answers,
  );
  return { ...shown, answers };
}

const authors = { "Added by": "Alex Rivera", "Last changed by": "Alex Rivera" };

const title = (name: string) => screen.findByRole("heading", { level: 1, name });
const panel = async (name: RegExp | string) => within(await screen.findByRole("region", { name }));
const itemsOf = async (name: RegExp) => (await panel(name)).getAllByRole("listitem").map((item) => item.textContent);

async function details() {
  const shown = await panel("Details");
  const values = shown.getAllByRole("definition");
  return Object.fromEntries(shown.getAllByRole("term").map((term, i) => [term.textContent, values[i]!.textContent]));
}

test("an organization's page shows its details, contacts and deals", async () => {
  open("/organizations/1");
  await title("Northwind");
  expect(await details()).toEqual({
    Industry: "Energy",
    Website: "northwind.example.com",
    "Open deals, US dollars": "$48,000",
    Notes: "Not set",
    ...authors,
  });
  expect(await itemsOf(/^Contacts/)).toEqual(["AnnaLead", "PriyaBuyerCustomer"]);
  expect(await itemsOf(/^Deals/)).toEqual([
    "ExpansionWonClosed6 Feb 2020",
    "RolloutProposal$48,000LateExpected close5 Jan 2020",
  ]);
  expect(screen.getByRole("link", { name: "Organizations" })).toHaveAttribute("href", "/organizations");
});

test("an organization with nothing linked says so", async () => {
  open("/organizations/1", { "GET contacts": { body: [stranger] }, "GET deals": { body: [unrelated] } });
  expect(await screen.findByText("No contacts yet.")).toBeVisible();
  expect(await screen.findByText("No deals yet.")).toBeVisible();
});

test("Add contact and Add deal start with the organization filled in", async () => {
  const { user } = open("/organizations/1");
  await user.click(await screen.findByRole("button", { name: "Add contact" }));
  expect(await screen.findByLabelText("Organization")).toHaveDisplayValue("Northwind");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await user.click(await screen.findByRole("button", { name: "Add deal" }));
  expect(await screen.findByLabelText("Organization")).toHaveDisplayValue("Northwind");
  expect(screen.getByLabelText("Main contact")).toHaveDisplayValue("No main contact");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a contact's page shows their details, deals and timeline", async () => {
  open("/contacts/5");
  await title("Priya");
  expect(await details()).toEqual({
    Status: "Customer",
    "Job title": "Buyer",
    Organization: "Northwind",
    Email: "priya@example.com",
    Phone: "555 0100",
    ...authors,
  });
  const deals = await panel(/^Deals/);
  expect(deals.getAllByRole("link").map((link) => link.textContent)).toEqual(["Expansion", "Rollout"]);
  expect(await screen.findByText("Called about terms")).toBeVisible();
});

test("details that aren't known say Not set", async () => {
  open("/contacts/8", {
    "GET contacts/8": { body: stranger },
    "GET activities?contact_id=8": { body: [] },
  });
  await title("Stranger");
  expect(await details()).toEqual({
    Status: "Lead",
    "Job title": "Not set",
    Organization: "Not set",
    Email: "Not set",
    Phone: "Not set",
    ...authors,
  });
});

test("Add deal on a contact starts with them and their organization, and sends both", async () => {
  const { user, sent } = open("/contacts/5", { "POST deals": { status: 201, body: unrelated } });
  await user.click(await screen.findByRole("button", { name: "Add deal" }));
  expect(await screen.findByLabelText("Main contact")).toHaveDisplayValue("Priya (Northwind)");
  expect(screen.getByLabelText("Organization")).toHaveDisplayValue("Northwind");
  await user.type(screen.getByLabelText(/^Name/), "Upgrade");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(sent).toEqual([
    {
      method: "POST",
      path: "deals",
      body: { name: "Upgrade", contact_id: 5, organization_id: 1, stage: "New", probability: 10 },
    },
  ]);
});

test("a late deal's page shows its details, expected revenue and timeline", async () => {
  open("/deals/7");
  await title("Rollout");
  expect(await details()).toEqual({
    Stage: "Proposal",
    "Value, US dollars": "$48,000",
    "Probability of close": "65%",
    "Expected revenue, US dollars": "$31,200",
    "Expected close": "5 Jan 2020Late",
    Organization: "Northwind",
    "Main contact": "Priya",
    ...authors,
  });
  expect(screen.getByRole("link", { name: "Northwind" })).toHaveAttribute("href", "/organizations/1");
  expect(await screen.findByText("Sent the quote")).toBeVisible();
});

test("a won deal shows when it closed, and is never late", async () => {
  open("/deals/9", { "GET deals/9": { body: expansion }, "GET activities?deal_id=9": { body: [] } });
  await title("Expansion");
  expect(await details()).toMatchObject({ Closed: "6 Feb 2020", "Value, US dollars": "Not set" });
});

test("a deal with no links or close date says so", async () => {
  open("/deals/10", {
    "GET deals/10": { body: { ...unrelated, close_date: null } },
    "GET activities?deal_id=10": { body: [] },
  });
  await title("Unrelated");
  expect(await details()).toMatchObject({
    "Expected close": "Not set",
    Organization: "Not set",
    "Main contact": "Not set",
  });
});

test.each([
  ["organizations", 1, northwind, "Northwind", "Save organization"],
  ["contacts", 5, priya, "Priya", "Save contact"],
  ["deals", 7, rollout, "Rollout", "Save deal"],
])("editing from a page in %s shows the change", async (kind, id, record, name, saveLabel) => {
  const path = `${kind}/${id}`;
  const { user, sent, answers } = open(`/${path}`, { [`PATCH ${path}`]: { body: record } });
  await title(name);
  await user.click(screen.getByRole("button", { name: "Edit" }));
  const nameBox = await screen.findByLabelText(/^Name/);
  expect(nameBox).toHaveValue(name);
  await user.type(nameBox, " 2");
  answers[`GET ${path}`] = { body: { ...record, name: `${name} 2` } };
  await user.click(screen.getByRole("button", { name: saveLabel }));
  expect(await title(`${name} 2`)).toBeVisible();
  expect(sent).toEqual([{ method: "PATCH", path, body: { name: `${name} 2` } }]);
});

test("deleting a deal returns to the list without it", async () => {
  const { user, sent, answers } = open("/deals/7", {
    "GET deals/7/delete-impact": { body: { activities_kept: 1, activities_deleted: 0 } },
    "DELETE deals/7": {},
  });
  await title("Rollout");
  await user.click(screen.getByRole("button", { name: "Delete" }));
  const question = within(await screen.findByRole("alertdialog", { name: "Delete Rollout?" }));
  await question.findByText("This can't be undone.");
  answers["GET deals"] = { body: [expansion, unrelated] };
  await user.click(question.getByRole("button", { name: "Delete" }));
  expect(await title("Deals")).toBeVisible();
  expect(await screen.findByRole("link", { name: "Expansion" })).toBeVisible();
  expect(screen.queryByRole("link", { name: "Rollout" })).not.toBeInTheDocument();
  expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual(["DELETE deals/7"]);
});

test("cancelling a delete stays on the page", async () => {
  const { user, sent } = open("/organizations/1", {
    "GET organizations/1/delete-impact": { body: { contacts: 2, deals: 2 } },
  });
  await title("Northwind");
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await user.click(await screen.findByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(await title("Northwind")).toBeVisible();
  expect(sent).toEqual([]);
});

test("a record that no longer exists says so, with a link to the list", async () => {
  open("/contacts/99", { "GET contacts/99": { status: 404, body: { message: "Not found" } } });
  await title("Contact not found");
  expect(screen.getByText("This contact no longer exists.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Go to contacts" })).toHaveAttribute("href", "/contacts");
});

test("an address that can't be a record is missing without asking the backend", async () => {
  open("/deals/nonsense");
  await title("Deal not found");
  expect(fetch).not.toHaveBeenCalled();
});

test.each([
  ["/organizations/1", "GET organizations/1", northwind],
  ["/contacts/5", "GET contacts/5", priya],
  ["/deals/7", "GET deals/7", rollout],
])("%s shows who added the record and who last changed it", async (address, answer, record) => {
  open(address, { [answer]: { body: { ...record, changed_by: "sam@example.com" } } });
  await title(record.name);
  expect(await details()).toMatchObject({ "Added by": "Alex Rivera", "Last changed by": "sam@example.com" });
});
