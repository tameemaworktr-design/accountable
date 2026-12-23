import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { organization, show } from "../test/render";
import { OrganizationForm } from "./OrganizationForm";

const nameBox = () => screen.getByLabelText(/^Name/);
const save = () => screen.getByRole("button", { name: "Save organization" });

test("a missing name is explained beside the field, and nothing is sent", async () => {
  const { user, sent } = show(<OrganizationForm onClose={vi.fn()} />);
  await user.type(screen.getByLabelText("Industry"), "Retail");
  await user.click(save());
  await waitFor(() => expect(nameBox()).toHaveAccessibleDescription("Enter a name."));
  expect(nameBox()).toBeInvalid();
  expect(screen.getByLabelText("Industry")).toHaveValue("Retail");
  expect(sent).toEqual([]);
});

test("a problem the backend finds sits beside its field and keeps what was typed", async () => {
  const onClose = vi.fn();
  const { user } = show(<OrganizationForm onClose={onClose} />, {
    "POST organizations": {
      status: 422,
      body: { message: "Some fields need another look.", errors: { website: "Enter a web address." } },
    },
  });
  await user.type(nameBox(), "Northwind");
  await user.type(screen.getByLabelText("Website"), "refused.example.com");
  await user.click(save());
  await waitFor(() => expect(screen.getByLabelText("Website")).toHaveAccessibleDescription("Enter a web address."));
  expect(screen.getByLabelText("Website")).toHaveFocus();
  expect([nameBox(), screen.getByLabelText("Website")].map((box) => (box as HTMLInputElement).value)).toEqual([
    "Northwind",
    "refused.example.com",
  ]);
  expect(onClose).not.toHaveBeenCalled();
});

test.each(["nonsense", "javascript:alert(1)", "two words.com", "ftp://a.example.com"])(
  "%s isn't sent as a website",
  async (link) => {
    const { user, sent } = show(<OrganizationForm onClose={vi.fn()} />);
    await user.type(nameBox(), "Northwind");
    await user.type(screen.getByLabelText("Website"), link);
    await user.click(save());
    await waitFor(() => expect(screen.getByLabelText("Website")).toBeInvalid());
    expect(sent).toEqual([]);
  },
);

test("when saving fails, a message explains and the form stays open", async () => {
  const onClose = vi.fn();
  const { user } = show(<OrganizationForm onClose={onClose} />, { "POST organizations": { status: 500 } });
  await user.type(nameBox(), "Northwind");
  await user.click(save());
  expect(
    await screen.findByText(/Couldn't save the organization\. Check that Accountable is still running/),
  ).toBeInTheDocument();
  expect(nameBox()).toHaveValue("Northwind");
  expect(onClose).not.toHaveBeenCalled();
});

test("closing a changed form asks first", async () => {
  const onClose = vi.fn();
  const { user } = show(<OrganizationForm organization={organization(1, "Northwind")} onClose={onClose} />);
  await user.type(nameBox(), " Trading");
  await user.keyboard("{Escape}");
  expect(await screen.findByRole("alertdialog", { name: "Close without saving?" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(nameBox()).toHaveValue("Northwind Trading");
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await user.click(await screen.findByRole("button", { name: "Discard changes" }));
  expect(onClose).toHaveBeenCalledOnce();
});

test("closing an unchanged form doesn't ask", async () => {
  const onClose = vi.fn();
  const { user } = show(<OrganizationForm organization={organization(1, "Northwind")} onClose={onClose} />);
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledOnce();
});
