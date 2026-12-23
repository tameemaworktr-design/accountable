import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { Button, Loaded } from "../components/ui";
import { activity, contact, deal, show } from "../test/render";
import { useDelete, useRecord, useRecords, useSave, useTimeline } from "./queries";

const requests = () => vi.mocked(fetch).mock.calls.map(([address, options]) => `${options?.method} ${String(address)}`);

function ContactNames() {
  const contacts = useRecords("contacts");
  return (
    <Loaded query={contacts} what="the contacts">
      {(all) => <p>{all.map(({ name }) => name).join(", ")}</p>}
    </Loaded>
  );
}

function DealPage() {
  const all = useRecords("deals");
  const open = useRecord("deals", 7);
  const other = useRecord("deals", 8);
  const timeline = useTimeline({ deal_id: 7 });
  const contactTimeline = useTimeline({ contact_id: 7 });
  const save = useSave();
  const remove = useDelete();
  const ready = [all, open, other, timeline, contactTimeline].every(({ isSuccess }) => isSuccess);
  return (
    <>
      {ready && <p>Ready</p>}
      <Button onClick={() => save.mutate({ kind: "deals", fields: { name: "New deal" } })}>Add</Button>
      <Button onClick={() => save.mutate({ kind: "deals", id: 7, fields: { value: 500 } })}>Edit</Button>
      <Button onClick={() => remove.mutate({ kind: "deals", id: 7 })}>Delete</Button>
    </>
  );
}

const DEAL_READS = [
  "GET /api/activities?contact_id=7",
  "GET /api/activities?deal_id=7",
  "GET /api/deals",
  "GET /api/deals/7",
  "GET /api/deals/8",
];

async function openDeal() {
  const shown = show(<DealPage />, {
    "GET deals": { body: [deal(), deal({ id: 8 })] },
    "GET deals/7": { body: deal() },
    "GET deals/8": { body: deal({ id: 8 }) },
    "GET activities?deal_id=7": { body: [activity(1)] },
    "GET activities?contact_id=7": { body: [] },
    "POST deals": { status: 201, body: deal({ id: 9 }) },
    "PATCH deals/7": { body: deal({ value: 500 }) },
    "DELETE deals/7": {},
  });
  await screen.findByText("Ready");
  expect(requests().sort()).toEqual(DEAL_READS);
  vi.mocked(fetch).mockClear();
  return shown;
}

test.each([
  ["Add", { method: "POST", path: "deals", body: { name: "New deal" } }],
  ["Edit", { method: "PATCH", path: "deals/7", body: { value: 500 } }],
])("%s saves only the given fields, then reloads everything on screen", async (name, expected) => {
  const { user, sent } = await openDeal();
  await user.click(screen.getByRole("button", { name }));
  await waitFor(() => expect(requests()).toHaveLength(1 + DEAL_READS.length));
  expect(sent).toEqual([expected]);
  expect(requests().slice(1).sort()).toEqual(DEAL_READS);
});

test("deleting reloads everything except the record that's gone and its timeline", async () => {
  const { user } = await openDeal();
  await user.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(requests()).toHaveLength(4));
  expect(requests()[0]).toBe("DELETE /api/deals/7");
  expect(requests().slice(1).sort()).toEqual([
    "GET /api/activities?contact_id=7",
    "GET /api/deals",
    "GET /api/deals/8",
  ]);
});

test("a brief failure is tried again without bothering the user", async () => {
  const answers: Parameters<typeof show>[1] = { "GET contacts": { status: 500 } };
  show(<ContactNames />, answers);
  await waitFor(() => expect(requests()).toHaveLength(1));
  answers["GET contacts"] = { body: [contact(1, "Priya Raman")] };
  expect(await screen.findByText("Priya Raman")).toBeVisible();
  expect(requests()).toHaveLength(2);
});

test("a refused request isn't repeated", async () => {
  show(<ContactNames />, { "GET contacts": { status: 400, body: { message: "Not allowed." } } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the contacts");
  expect(requests()).toHaveLength(1);
});
