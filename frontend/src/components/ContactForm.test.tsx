import { screen, waitFor, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { Contact } from "../api/types";
import { contact, organization, show } from "../test/render";
import { ContactForm } from "./ContactForm";

async function open({ existing, organizationId }: { existing?: Contact; organizationId?: number } = {}) {
  const onClose = vi.fn();
  const shown = show(<ContactForm contact={existing} organizationId={organizationId} onClose={onClose} />, {
    "GET organizations": { body: [organization(2, "Redfern"), organization(1, "Northwind")] },
    "POST contacts": { status: 201, body: contact(9, "Priya") },
    "PATCH contacts/5": { body: existing },
  });
  await screen.findByRole("dialog");
  const box = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
  const pressSave = () => shown.user.click(screen.getByRole("button", { name: "Save contact" }));
  const save = async () => {
    await pressSave();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    return shown.sent[0];
  };
  return { ...shown, box, pressSave, save };
}

test("a new contact is a lead with no organization, and only what was filled in is sent", async () => {
  const { user, box, save } = await open();
  await user.type(box(/^Name/), "Priya Raman");
  await user.type(box("Email"), "priya@example.com");
  expect(await save()).toEqual({
    method: "POST",
    path: "contacts",
    body: { name: "Priya Raman", email: "priya@example.com", status: "lead" },
  });
  expect(await screen.findByText("Contact saved")).toBeInTheDocument();
});

test("a contact added from an organization's page starts with that organization", async () => {
  const { user, box, save } = await open({ organizationId: 2 });
  expect(box("Organization")).toHaveDisplayValue("Redfern");
  await user.type(box(/^Name/), "Hugo");
  expect((await save())?.body).toMatchObject({ name: "Hugo", organization_id: 2 });
});

test("organizations are offered by name, after having none", async () => {
  const { box } = await open();
  const choices = within(box("Organization")).getAllByRole("option");
  expect(choices.map((choice) => choice.textContent)).toEqual(["No organization", "Northwind", "Redfern"]);
});

test("editing starts with what was saved, and sends only what changed", async () => {
  const existing = contact(5, "Priya", {
    job_title: "Buyer",
    email: "priya@example.com",
    phone: "555 0100",
    organization_id: 1,
    organization_name: "Northwind",
    status: "qualified",
  });
  const { user, box, save } = await open({ existing });
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeVisible();
  const shown = [/^Name/, "Job title", "Organization", "Email", "Phone", "Status"].map((name) => box(name).value);
  expect(shown).toEqual(["Priya", "Buyer", "1", "priya@example.com", "555 0100", "qualified"]);
  await user.selectOptions(box("Organization"), "No organization");
  await user.selectOptions(box("Status"), "Customer");
  await user.clear(box("Phone"));
  expect(await save()).toEqual({
    method: "PATCH",
    path: "contacts/5",
    body: { organization_id: null, status: "customer", phone: null },
  });
});

test.each(["priya", "priya@example", "priya raman@example.com"])("%s isn't sent as an email", async (typed) => {
  const { user, box, pressSave, sent } = await open();
  await user.type(box(/^Name/), "Priya");
  await user.type(box("Email"), typed);
  await pressSave();
  await waitFor(() =>
    expect(box("Email")).toHaveAccessibleDescription("Enter a full email address, such as name@example.com."),
  );
  expect(sent).toEqual([]);
});
