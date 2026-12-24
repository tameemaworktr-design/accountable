import { screen, waitFor, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { today } from "../lib/dates";
import { activity, show } from "../test/render";
import { Timeline, TimelinePanel } from "./Timeline";

const entries = [
  activity(1, { description: "Oldest", happened_at: "2026-12-01T09:00:00Z" }),
  activity(2, { description: "Newest", happened_at: "2026-12-20T09:00:00Z", type: "call" }),
  activity(3, {
    description: "Moved from New to Qualified",
    happened_at: "2026-12-10T09:00:00Z",
    type: "stage_change",
    deal_id: 4,
    deal_name: "Rollout",
  }),
  activity(4, {
    description: "About an old deal",
    happened_at: "2026-12-05T09:00:00Z",
    deleted_deal_name: "Gone deal",
  }),
];

test("is newest first, by when things happened", () => {
  show(<Timeline entries={entries} of={{ contact_id: 1 }} />);
  const shown = screen.getAllByRole("listitem").map((item) => item.querySelector("p")?.textContent);
  expect(shown).toEqual(["Newest", "Moved from New to Qualified", "About an old deal", "Oldest"]);
});

test("stage changes can't be edited or deleted, and everything else can", () => {
  show(<Timeline entries={entries} of={{ contact_id: 1 }} />);
  for (const item of screen.getAllByRole("listitem")) {
    const buttons = within(item)
      .queryAllByRole("button")
      .map((button) => button.getAttribute("aria-label")?.split(" ")[0]);
    expect(buttons).toEqual(item.textContent?.includes("Moved from") ? [] : ["Edit", "Delete"]);
  }
});

test("a contact's timeline links to deals, and names deleted ones", () => {
  show(<Timeline entries={entries} of={{ contact_id: 1 }} />);
  expect(screen.getByRole("link", { name: "Rollout" })).toHaveAttribute("href", "/deals/4");
  expect(screen.getByText("Gone deal (deleted deal)")).toBeVisible();
});

test("overdue follow-ups say so until they're done", () => {
  const overdue = { follow_up_date: "2020-01-05" };
  show(<Timeline entries={[activity(1, overdue), activity(2, { ...overdue, done: true })]} of={{ contact_id: 1 }} />);
  expect(screen.getAllByText("Overdue")).toHaveLength(1);
  expect(screen.getByRole("checkbox", { name: "Done: Entry 1" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Done: Entry 2" })).toBeChecked();
});

test("an empty timeline says so", () => {
  show(<Timeline entries={[]} of={{ deal_id: 1 }} />);
  expect(screen.getByText("Nothing has been logged yet.")).toBeVisible();
});

test("a follow-up due today says so", () => {
  show(<Timeline entries={[activity(1, { follow_up_date: today() })]} of={{ contact_id: 1 }} />);
  expect(screen.getByText("Due today")).toBeVisible();
});

test("a deal's timeline links to contacts", () => {
  show(<Timeline entries={[activity(1), activity(2, { contact_id: null })]} of={{ deal_id: 4 }} />);
  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveTextContent("Priya Raman");
  expect(links[0]).toHaveAttribute("href", "/contacts/1");
});

const timeline = () => within(screen.getByRole("list", { name: "Timeline" }));

const visit = activity(1, { description: "Visited the shop", deal_id: 4, deal_name: "Rollout" });

async function openPanel(changes: Parameters<typeof show>[1] = {}) {
  const answers: NonNullable<typeof changes> = { "GET activities?contact_id=1": { body: [visit] }, ...changes };
  const shown = show(<TimelinePanel of={{ contact_id: 1 }} />, answers);
  await screen.findByText("Visited the shop");
  const reloadsAs = (body: unknown) => (answers["GET activities?contact_id=1"] = { body });
  return { ...shown, reloadsAs };
}

test("a logged activity appears on the timeline", async () => {
  const { user, sent, reloadsAs } = await openPanel({ "POST activities": { status: 201, body: activity(2) } });
  await user.click(screen.getByRole("button", { name: "Log activity" }));
  await user.type(await screen.findByLabelText(/^Description/), "Agreed a price");
  reloadsAs([visit, activity(2, { description: "Agreed a price" })]);
  await user.click(screen.getByRole("button", { name: "Save activity" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(sent[0]?.body).toMatchObject({ description: "Agreed a price", contact_id: 1 });
  expect(await timeline().findByText("Agreed a price")).toBeVisible();
  expect(timeline().getByText("Visited the shop")).toBeVisible();
});

test("an edited activity shows its new description", async () => {
  const { user, sent, reloadsAs } = await openPanel({ "PATCH activities/1": { body: visit } });
  await user.click(screen.getByRole("button", { name: "Edit note: Visited the shop" }));
  await user.type(await screen.findByLabelText(/^Description/), " twice");
  reloadsAs([{ ...visit, description: "Visited the shop twice" }]);
  await user.click(screen.getByRole("button", { name: "Save activity" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(sent).toEqual([{ method: "PATCH", path: "activities/1", body: { description: "Visited the shop twice" } }]);
  expect(await screen.findByText("Visited the shop twice")).toBeVisible();
});

test("deleting an activity asks first, naming the timelines it will leave", async () => {
  const { user, sent, reloadsAs } = await openPanel({ "DELETE activities/1": {} });
  await user.click(screen.getByRole("button", { name: "Delete note: Visited the shop" }));
  const question = await screen.findByRole("alertdialog", { name: "Delete this note?" });
  expect(question).toHaveTextContent(
    '"Visited the shop" will be removed from the timeline of Priya Raman and Rollout. This can\'t be undone.',
  );
  expect(sent).toEqual([]);
  reloadsAs([]);
  await user.click(within(question).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText("Nothing has been logged yet.")).toBeInTheDocument();
  expect(sent.map(({ method, path }) => `${method} ${path}`)).toEqual(["DELETE activities/1"]);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test("when deleting fails, a message explains and the activity stays", async () => {
  const { user } = await openPanel({ "DELETE activities/1": { status: 500 } });
  await user.click(screen.getByRole("button", { name: "Delete note: Visited the shop" }));
  const question = await screen.findByRole("alertdialog");
  await user.click(within(question).getByRole("button", { name: "Delete" }));
  expect(await screen.findByText(/Couldn't delete the activity\. Check that Accountable/)).toBeInTheDocument();
  await user.click(within(question).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(question).not.toBeInTheDocument());
  expect(timeline().getByText("Visited the shop")).toBeVisible();
});

test("a timeline that doesn't load can be tried again", async () => {
  const answers: Parameters<typeof show>[1] = { "GET activities?deal_id=4": { status: 500 } };
  const { user } = show(<TimelinePanel of={{ deal_id: 4 }} />, answers);
  expect(await screen.findByText("Couldn't load the timeline")).toBeVisible();
  answers["GET activities?deal_id=4"] = { body: [visit] };
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Visited the shop")).toBeVisible();
});

test("each entry shows who added it, and who changed it if that was someone else", () => {
  const changed = activity(2, { changed_by: "sam@example.com" });
  show(<Timeline entries={[activity(1), changed]} of={{ contact_id: 1 }} />);
  const [second, first] = screen.getAllByRole("listitem");
  expect(within(first!).getByText("Added by Alex Rivera")).toBeVisible();
  expect(within(second!).getByText("Added by Alex Rivera, changed by sam@example.com")).toBeVisible();
});
