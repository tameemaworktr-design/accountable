import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { Deal } from "../api/types";
import { today } from "../lib/dates";
import { contact, deal, organization, show } from "../test/render";
import { DealForm } from "./DealForm";

const lists = {
  "GET organizations": { body: [organization(1, "Northwind"), organization(2, "Redfern")] },
  "GET contacts": {
    body: [contact(5, "Priya", { organization_id: 1, organization_name: "Northwind" }), contact(6, "Hugo")],
  },
};

async function open(existing?: Deal, start?: Parameters<typeof DealForm>[0]["start"]) {
  const onClose = vi.fn();
  const screenShown = show(<DealForm deal={existing} start={start} onClose={onClose} />, {
    ...lists,
    "PATCH deals/7": { body: existing },
    "POST deals": { status: 201, body: deal() },
  });
  await screen.findByRole("dialog");
  const box = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
  const save = async () => {
    await screenShown.user.click(screen.getByRole("button", { name: "Save deal" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    return screenShown.sent[0];
  };
  return { ...screenShown, box, save, onClose };
}

test("choosing a stage updates the probability and close date straight away", async () => {
  const { user, box } = await open(deal());
  const values = () => [box("Probability, %").value, box(/Expected close|Closed/).value];
  expect(values()).toEqual(["65", "2030-02-01"]);
  await user.selectOptions(box("Stage"), "Negotiation");
  expect(values()).toEqual(["75", "2030-02-01"]);
  await user.selectOptions(box("Stage"), "Won");
  expect(values()).toEqual(["100", today()]);
  expect(box("Closed")).toBeVisible();
  await user.selectOptions(box("Stage"), "New");
  expect(values()).toEqual(["10", "2030-02-01"]);
  await user.selectOptions(box("Stage"), "Proposal");
  expect(values()).toEqual(["65", "2030-02-01"]);
});

test("reopening a deal clears its close date and sends it as blank", async () => {
  const { user, box, save } = await open(deal({ stage: "Won", probability: 100, close_date: "2026-11-05" }));
  await user.selectOptions(box("Stage"), "Negotiation");
  expect(box("Expected close").value).toBe("");
  expect((await save())?.body).toEqual({ stage: "Negotiation", probability: 75, close_date: null });
});

test("choosing a contact fills in a blank organization, and leaves a chosen one alone", async () => {
  const { user, box } = await open();
  await user.selectOptions(box("Main contact"), "Hugo");
  expect(box("Organization").value).toBe("");
  await user.selectOptions(box("Main contact"), "Priya (Northwind)");
  expect(box("Organization").value).toBe("1");
  await user.selectOptions(box("Organization"), "Redfern");
  await user.selectOptions(box("Main contact"), "Hugo");
  await user.selectOptions(box("Main contact"), "Priya (Northwind)");
  expect(box("Organization").value).toBe("2");
});

test("only changed fields are sent, so an old probability is never sent back", async () => {
  const { user, box, save } = await open(deal());
  await user.type(box(/^Name/), " 2");
  await user.clear(box("Value, US dollars"));
  expect(await save()).toEqual({ method: "PATCH", path: "deals/7", body: { name: "Rollout 2", value: null } });
});

test("a probability put back to its old number with a new stage is still sent", async () => {
  const { user, box, save } = await open(deal());
  await user.selectOptions(box("Stage"), "Negotiation");
  await user.clear(box("Probability, %"));
  await user.type(box("Probability, %"), "65");
  expect((await save())?.body).toEqual({ stage: "Negotiation", probability: 65, close_date: "2030-02-01" });
});

test("a new deal sends what was filled in, with its value as a number", async () => {
  const { user, box, save } = await open(undefined, { stage: "Won", contact_id: 5, organization_id: 1 });
  expect(box("Stage").value).toBe("Won");
  await user.type(box(/^Name/), "Big one");
  await user.type(box("Value, US dollars"), "$48,000");
  expect(await save()).toEqual({
    method: "POST",
    path: "deals",
    body: { name: "Big one", contact_id: 5, organization_id: 1, stage: "Won", value: 48000, close_date: today() },
  });
});

test("bad numbers and a missing closed date are caught before saving", async () => {
  const { user, box, sent } = await open(deal());
  await user.clear(box("Value, US dollars"));
  await user.type(box("Value, US dollars"), "12.50");
  await user.clear(box("Probability, %"));
  await user.type(box("Probability, %"), "101");
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await screen.findByText("Enter whole dollars, from 0 to 1,000,000,000.")).toBeVisible();
  expect(screen.getByText("Enter a whole number from 0 to 100.")).toBeVisible();
  await user.selectOptions(box("Stage"), "Lost");
  await user.clear(box("Closed"));
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await screen.findByText("Enter the date this deal closed.")).toBeVisible();
  expect(sent).toEqual([]);
});

test("a typed close date comes back when a closed stage was only chosen by mistake", async () => {
  const { user, box } = await open();
  await user.type(box("Expected close"), "2031-05-01");
  await user.selectOptions(box("Stage"), "Won");
  await user.selectOptions(box("Stage"), "Lost");
  expect(box("Closed").value).toBe(today());
  await user.selectOptions(box("Stage"), "New");
  expect(box("Expected close").value).toBe("2031-05-01");
});

test("a new date typed for a saved deal survives going back to its own stage", async () => {
  const { user, box, save } = await open(deal());
  await user.clear(box("Expected close"));
  await user.type(box("Expected close"), "2031-05-01");
  await user.selectOptions(box("Stage"), "Won");
  await user.selectOptions(box("Stage"), "Proposal");
  expect((await save())?.body).toEqual({ close_date: "2031-05-01" });
});

test("a closed deal can be renamed even if the computer's date has gone back since", async () => {
  const { user, box, save } = await open(deal({ stage: "Won", probability: 100, close_date: "2099-01-01" }));
  await user.type(box(/^Name/), " 2");
  expect((await save())?.body).toEqual({ name: "Rollout 2" });
});

test("a won deal's probability is fixed, and reopening it explains the close date", async () => {
  const { user, box } = await open(deal({ stage: "Won", probability: 100, close_date: "2026-11-05" }));
  expect(box("Probability, %")).toHaveAttribute("readonly");
  expect(box("Probability, %")).toHaveAccessibleDescription("A deal at Won is always 100%.");
  await user.selectOptions(box("Stage"), "Proposal");
  expect(box("Probability, %")).not.toHaveAttribute("readonly");
  expect(box("Expected close")).toHaveAccessibleDescription(
    "This reopens the deal. Enter a new date, or leave it blank.",
  );
});

test("a deal can't have closed in the future", async () => {
  const { user, box, sent } = await open(deal());
  await user.selectOptions(box("Stage"), "Won");
  fireEvent.change(box("Closed"), { target: { value: "2099-01-01" } });
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await screen.findByText("The date a deal closed can't be in the future.")).toBeVisible();
  expect(sent).toEqual([]);
});
