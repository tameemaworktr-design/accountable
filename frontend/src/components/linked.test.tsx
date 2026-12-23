import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useRecords } from "../api/queries";
import { contact, organization, show } from "../test/render";
import { FormLoader, RecordOptions } from "./linked";

function ChoosePerson({ onClose }: { onClose: () => void }) {
  const organizations = useRecords("organizations");
  const contacts = useRecords("contacts");
  return (
    <FormLoader queries={[organizations, contacts]} onClose={onClose}>
      {() => (
        <select aria-label="Person">
          <RecordOptions records={contacts.data!} />
        </select>
      )}
    </FormLoader>
  );
}

const people = [
  contact(1, "Priya", { organization_id: 1, organization_name: "Northwind" }),
  contact(2, "hugo"),
  contact(3, "Ana"),
];

test("the form waits for its choices, then offers them by name with their organization", async () => {
  show(<ChoosePerson onClose={vi.fn()} />, {
    "GET organizations": { body: [organization(1, "Northwind")] },
    "GET contacts": { body: people },
  });
  expect(screen.queryByLabelText("Person")).not.toBeInTheDocument();
  await screen.findByLabelText("Person");
  const choices = screen.getAllByRole("option").map((choice) => choice.textContent);
  expect(choices).toEqual(["Ana", "hugo", "Priya (Northwind)"]);
});

test("choices that don't load are explained, and trying again opens the form", async () => {
  const answers: Parameters<typeof show>[1] = {
    "GET organizations": { body: [organization(1, "Northwind")] },
    "GET contacts": { status: 500 },
  };
  const { user } = show(<ChoosePerson onClose={vi.fn()} />, answers);
  expect(await screen.findByRole("dialog", { name: "Couldn't open the form" })).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent("Check that Accountable is still running, then try again.");
  answers["GET contacts"] = { body: people };
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByLabelText("Person")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the message can be closed instead", async () => {
  const onClose = vi.fn();
  const { user } = show(<ChoosePerson onClose={onClose} />, {
    "GET organizations": { status: 500 },
    "GET contacts": { status: 500 },
  });
  await user.click(await screen.findByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledOnce();
});
