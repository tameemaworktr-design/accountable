import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { activity, show } from "../test/render";
import { FollowUpCheckbox } from "./FollowUpCheckbox";

const followUp = (done: boolean) => activity(3, { description: "Send a quote", follow_up_date: "2030-03-01", done });
const checkbox = () => screen.getByRole("checkbox", { name: "Done: Send a quote" });
const saved = { "PATCH activities/3": { body: followUp(true) } };
const patch = (done: boolean) => ({ method: "PATCH", path: "activities/3", body: { done } });

test("ticking a follow-up marks it done, and Undo puts it back", async () => {
  const { user, sent } = show(<FollowUpCheckbox activity={followUp(false)} />, saved);
  await user.click(checkbox());
  expect(await screen.findByText("Follow-up marked done")).toBeInTheDocument();
  expect(sent).toEqual([patch(true)]);
  await user.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(sent).toEqual([patch(true), patch(false)]));
});

test("unticking a done follow-up reopens it, and Undo marks it done again", async () => {
  const { user, sent } = show(<FollowUpCheckbox activity={followUp(true)} />, saved);
  expect(checkbox()).toBeChecked();
  await user.click(checkbox());
  expect(await screen.findByText("Follow-up reopened")).toBeInTheDocument();
  expect(sent).toEqual([patch(false)]);
  await user.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(sent).toEqual([patch(false), patch(true)]));
});

test("when saving fails, a message explains and the follow-up stays as it was", async () => {
  const { user } = show(<FollowUpCheckbox activity={followUp(false)} />, { "PATCH activities/3": { status: 500 } });
  await user.click(checkbox());
  expect(await screen.findByText(/Couldn't save the follow-up\. Check that Accountable/)).toBeInTheDocument();
  expect(screen.queryByText("Follow-up marked done")).not.toBeInTheDocument();
  expect(checkbox()).not.toBeChecked();
  expect(checkbox()).toBeEnabled();
});
