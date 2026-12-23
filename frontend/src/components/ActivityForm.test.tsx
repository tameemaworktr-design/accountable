import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { Activity } from "../api/types";
import { activity, show } from "../test/render";
import { ActivityForm } from "./ActivityForm";

function open(existing?: Activity) {
  const onClose = vi.fn();
  const shown = show(<ActivityForm activity={existing} of={{ contact_id: 1 }} onClose={onClose} />, {
    "POST activities": { status: 201, body: activity(9) },
    "PATCH activities/3": { body: existing },
  });
  const box = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name);
  const pressSave = () => shown.user.click(screen.getByRole("button", { name: "Save activity" }));
  const save = async () => {
    await pressSave();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    return shown.sent[0];
  };
  return { ...shown, box, pressSave, save, onClose };
}

const setMoment = (box: HTMLInputElement, moment: string) => fireEvent.change(box, { target: { value: moment } });

test("a new activity goes on the timeline it was logged from, at the moment it's saved", async () => {
  const { user, box, save } = open();
  expect(box("When it happened").value).not.toBe("");
  await user.selectOptions(box("Type"), "Call");
  await user.type(box(/^Description/), "Asked about prices");
  expect(await save()).toEqual({
    method: "POST",
    path: "activities",
    body: { type: "call", description: "Asked about prices", done: false, contact_id: 1 },
  });
  expect(await screen.findByText("Activity saved")).toBeInTheDocument();
});

test("a time chosen by the user is sent in UTC", async () => {
  const { user, box, save } = open();
  await user.type(box(/^Description/), "Met at the fair");
  setMoment(box("When it happened"), "2026-01-15T14:30");
  expect((await save())?.body).toMatchObject({ happened_at: new Date(2026, 0, 15, 14, 30).toISOString() });
});

test.each([
  ["", "Enter when this happened."],
  ["2099-01-01T09:00", "This can't be in the future. Use a follow-up date for what's next."],
])("'%s' isn't accepted as when it happened", async (moment, problem) => {
  const { user, box, pressSave, sent } = open();
  await user.type(box(/^Description/), "Met at the fair");
  setMoment(box("When it happened"), moment);
  await pressSave();
  await waitFor(() => expect(box("When it happened")).toHaveAccessibleDescription(problem));
  expect(sent).toEqual([]);
});

test("a blank description is explained beside the field, and nothing is sent", async () => {
  const { user, box, pressSave, sent } = open();
  await user.type(box(/^Description/), "   ");
  await pressSave();
  await waitFor(() => expect(box(/^Description/)).toHaveAccessibleDescription("Enter a description."));
  expect(sent).toEqual([]);
});

test("a follow-up can be marked done once it has a date", async () => {
  const { user, box, save } = open();
  await user.type(box(/^Description/), "Sent a quote");
  expect(screen.queryByLabelText("Follow-up is done")).not.toBeInTheDocument();
  await user.type(box("Follow-up date"), "2030-03-01");
  await user.click(box("Follow-up is done"));
  expect((await save())?.body).toMatchObject({ follow_up_date: "2030-03-01", done: true });
});

test("editing starts with what was saved, and sends only what changed", async () => {
  const { user, box, save } = open(
    activity(3, { type: "email", description: "Sent a quote", follow_up_date: "2030-03-01" }),
  );
  expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeVisible();
  expect([box("Type").value, box(/^Description/).value]).toEqual(["email", "Sent a quote"]);
  await user.clear(box("Follow-up date"));
  expect(screen.queryByLabelText("Follow-up is done")).not.toBeInTheDocument();
  expect(await save()).toEqual({ method: "PATCH", path: "activities/3", body: { follow_up_date: null } });
});
