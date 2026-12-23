import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useRecords } from "../api/queries";
import type { Deal } from "../api/types";
import { deal, show } from "../test/render";
import { columnsOf, type Move } from "./board";
import { STAGES } from "./stages";
import { useBoard } from "./useBoard";

const alpha = deal({ id: 1, name: "Alpha", stage: "New", probability: 10, position: 0 });
const bravo = deal({ id: 2, name: "Bravo", stage: "New", probability: 10, position: 1 });
const won = deal({ id: 3, name: "Sold", stage: "Won", probability: 100, close_date: "2026-11-05", position: 0 });
const lost = deal({ id: 4, name: "Missed", stage: "Lost", probability: 0, close_date: "2026-11-05", position: 0 });

const reopenedWon: Deal = { ...won, stage: "New", probability: 10, close_date: null, position: 2 };
const reopenedLost: Deal = { ...lost, stage: "New", probability: 10, close_date: null, position: 3 };

function BoardInWords({ saved, moves }: { saved: Deal[]; moves: Record<string, Move> }) {
  const { deals, move, reopened, dismissReopened } = useBoard(saved);
  const columns = columnsOf(deals);
  return (
    <>
      {STAGES.map((stage) => (
        <p key={stage}>{`${stage}: ${columns[stage].map(({ name }) => name).join(", ")}`}</p>
      ))}
      {Object.entries(moves).map(([name, next]) => (
        <button key={name} onClick={() => move(next)}>
          {name}
        </button>
      ))}
      {reopened && <button onClick={dismissReopened}>New date for {reopened.name}</button>}
    </>
  );
}

function SavedBoard({ moves }: { moves: Record<string, Move> }) {
  const { data } = useRecords("deals");
  return data && <BoardInWords saved={data} moves={moves} />;
}

type Answers = NonNullable<Parameters<typeof show>[1]>;

/** Shows the board, with each save left unanswered until `answerNext` is called. */
async function open(moves: Record<string, Move>, answers: Answers) {
  const shown = show(<SavedBoard moves={moves} />, answers);
  const unanswered: (() => void)[] = [];
  const backend = fetch;
  vi.stubGlobal("fetch", async (address: string, options: RequestInit) => {
    const answer = await backend(address, options);
    if (options.method === "POST") await new Promise<void>((resolve) => unanswered.push(resolve));
    return answer;
  });
  await screen.findByRole("button", { name: Object.keys(moves)[0] });
  const answerNext = async () => {
    await waitFor(() => expect(unanswered).not.toHaveLength(0));
    unanswered.shift()!();
  };
  const choose = (name: string) => shown.user.click(screen.getByRole("button", { name }));
  return { ...shown, answerNext, choose };
}

const column = (words: string) => screen.getByText(words, { exact: true });
const question = () => screen.queryByRole("button", { name: /^New date for/ })?.textContent;

test("a move shows before it's saved, and the backend's answer then takes over", async () => {
  const answers: Answers = {
    "GET deals": { body: [alpha, bravo] },
    "POST deals/1/move": { body: { ...alpha, name: "Alpha as saved", stage: "Won" } },
  };
  const { sent, choose, answerNext } = await open({ "Win Alpha": { id: 1, stage: "Won", before: null } }, answers);
  await choose("Win Alpha");
  expect(column("New: Bravo")).toBeVisible();
  expect(column("Won: Alpha")).toBeVisible();
  expect(sent).toEqual([{ method: "POST", path: "deals/1/move", body: { stage: "Won", before_deal_id: null } }]);

  answers["GET deals"] = { body: [bravo, { ...alpha, name: "Alpha as saved", stage: "Won" }] };
  await answerNext();
  expect(await screen.findByText("Won: Alpha as saved")).toBeVisible();
});

test("moves are saved one at a time, in order", async () => {
  const answers: Answers = {
    "GET deals": { body: [alpha, bravo] },
    "POST deals/1/move": { body: { ...alpha, stage: "Proposal" } },
    "POST deals/2/move": { body: { ...bravo, stage: "Proposal", position: 0 } },
  };
  const { sent, choose, answerNext } = await open(
    {
      "Move Alpha": { id: 1, stage: "Proposal", before: null },
      "Move Bravo": { id: 2, stage: "Proposal", before: 1 },
    },
    answers,
  );
  await choose("Move Alpha");
  await choose("Move Bravo");
  expect(column("Proposal: Bravo, Alpha")).toBeVisible();
  expect(sent.map(({ path }) => path)).toEqual(["deals/1/move"]);

  await answerNext();
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toEqual({ method: "POST", path: "deals/2/move", body: { stage: "Proposal", before_deal_id: 1 } });
});

test("a failed move puts everything back, and the moves waiting behind it are dropped", async () => {
  const { sent, choose, answerNext } = await open(
    { "Move Alpha": { id: 1, stage: "Proposal", before: null }, "Move Bravo": { id: 2, stage: "Lost", before: null } },
    { "GET deals": { body: [alpha, bravo] }, "POST deals/1/move": { status: 500 } },
  );
  await choose("Move Alpha");
  await choose("Move Bravo");
  expect(column("Lost: Bravo")).toBeVisible();
  await answerNext();
  expect(await screen.findByText("New: Alpha, Bravo")).toBeVisible();
  expect(
    await screen.findByText(/Couldn't move the deal, so it's back where it was\. Check that Accountable/),
  ).toBeInTheDocument();
  expect(sent).toHaveLength(1);
});

test("a move saved before a failed one stays, and the backend's reason is shown", async () => {
  const movedAlpha: Deal = { ...alpha, stage: "Proposal", probability: 50 };
  const answers: Answers = {
    "GET deals": { body: [alpha, bravo] },
    "POST deals/1/move": { body: movedAlpha },
    "POST deals/2/move": {
      status: 422,
      body: { message: "Look again.", errors: { before_deal_id: "The board has changed since." } },
    },
  };
  const { choose, answerNext } = await open(
    { "Move Alpha": { id: 1, stage: "Proposal", before: null }, "Move Bravo": { id: 2, stage: "Lost", before: null } },
    answers,
  );
  await choose("Move Alpha");
  await choose("Move Bravo");
  answers["GET deals"] = { body: [movedAlpha, { ...bravo, position: 0 }] };
  await answerNext();
  await answerNext();
  expect(await screen.findByText(/back where it was\. The board has changed since\./)).toBeInTheDocument();
  expect(column("New: Bravo")).toBeVisible();
  expect(column("Proposal: Alpha")).toBeVisible();
});

test("asks for a new date for each reopened deal in turn, once every move is saved", async () => {
  const answers: Answers = {
    "GET deals": { body: [won, lost] },
    "POST deals/3/move": { body: reopenedWon },
    "POST deals/4/move": { body: reopenedLost },
  };
  const { choose, answerNext } = await open(
    { "Reopen Sold": { id: 3, stage: "New", before: null }, "Reopen Missed": { id: 4, stage: "New", before: null } },
    answers,
  );
  await choose("Reopen Sold");
  await choose("Reopen Missed");
  answers["GET deals"] = { body: [reopenedWon, reopenedLost] };
  await answerNext();
  expect(question()).toBeUndefined();
  await answerNext();
  await waitFor(() => expect(question()).toBe("New date for Sold"));
  await choose("New date for Sold");
  expect(question()).toBe("New date for Missed");
  await choose("New date for Missed");
  expect(question()).toBeUndefined();
});

test("a deal reopened then closed again before saving finishes isn't asked about", async () => {
  const answers: Answers = { "GET deals": { body: [won] }, "POST deals/3/move": { body: reopenedWon } };
  const { sent, choose, answerNext } = await open(
    { "Reopen Sold": { id: 3, stage: "New", before: null }, "Lose Sold": { id: 3, stage: "Lost", before: null } },
    answers,
  );
  await choose("Reopen Sold");
  await choose("Lose Sold");
  const closedAgain = { ...won, stage: "Lost", probability: 0, name: "Sold, then lost" };
  answers["POST deals/3/move"] = { body: closedAgain };
  answers["GET deals"] = { body: [closedAgain] };
  await answerNext();
  await answerNext();
  expect(await screen.findByText("Lost: Sold, then lost")).toBeVisible();
  expect(sent).toHaveLength(2);
  expect(question()).toBeUndefined();
});

test("moving between open stages doesn't ask for a date", async () => {
  const moved = { ...alpha, stage: "Qualified", name: "Alpha as saved" };
  const answers: Answers = { "GET deals": { body: [alpha] }, "POST deals/1/move": { body: moved } };
  const { choose, answerNext } = await open({ "Move Alpha": { id: 1, stage: "Qualified", before: null } }, answers);
  await choose("Move Alpha");
  answers["GET deals"] = { body: [moved] };
  await answerNext();
  expect(await screen.findByText("Qualified: Alpha as saved")).toBeVisible();
  expect(question()).toBeUndefined();
});
