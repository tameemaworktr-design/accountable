// Validation, failed saves and closing are covered in FormDialog.test.tsx, which uses this form
import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { organization, show } from "../test/render";
import { OrganizationForm } from "./OrganizationForm";

const box = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);

test.each(["www.example.com", "https://example.com/shop", "example.com:8080"])(
  "a new organization can have %s as its website",
  async (website) => {
    const onClose = vi.fn();
    const { user, sent } = show(<OrganizationForm onClose={onClose} />, {
      "POST organizations": { status: 201, body: organization(1, "Northwind") },
    });
    await user.type(box(/^Name/), "Northwind");
    await user.type(box("Website"), website);
    await user.click(screen.getByRole("button", { name: "Save organization" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(sent).toEqual([{ method: "POST", path: "organizations", body: { name: "Northwind", website } }]);
    expect(await screen.findByText("Organization saved")).toBeInTheDocument();
  },
);

test("editing starts with what was saved, and sends only what changed", async () => {
  const onClose = vi.fn();
  const existing = { ...organization(4, "Northwind"), industry: "Retail", notes: "Prefers email" };
  const { user, sent } = show(<OrganizationForm organization={existing} onClose={onClose} />, {
    "PATCH organizations/4": { body: existing },
  });
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeVisible();
  expect([box("Industry").value, box("Notes").value]).toEqual(["Retail", "Prefers email"]);
  await user.clear(box("Notes"));
  await user.type(box("Industry"), " and trade");
  await user.click(screen.getByRole("button", { name: "Save organization" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(sent).toEqual([
    { method: "PATCH", path: "organizations/4", body: { industry: "Retail and trade", notes: null } },
  ]);
});
