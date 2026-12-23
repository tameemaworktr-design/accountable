import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import type { Deal } from "../api/types";
import { layOutBoard } from "../test/boardLayout";
import { deal, show } from "../test/render";
import { Pipeline } from "./Pipeline";

const open = deal({ id: 1, name: "Rollout", stage: "Proposal", value: 1000, probability: 50 });
const lost = deal({ id: 2, name: "Refit", stage: "Lost", value: 4000, probability: 0, close_date: "2026-11-05" });
const newlyOpen: Deal = { ...lost, stage: "New", probability: 10, close_date: null };

type Answers = NonNullable<Parameters<typeof show>[1]>;

async function showPipeline(deals: Deal[], extra: Answers = {}) {
  const answers: Answers = {
    "GET deals": { body: deals },
    "GET organizations": { body: [] },
    "GET contacts": { body: [] },
    ...extra,
  };
  const shown = show(<Pipeline />, answers);
  await screen.findByRole("heading", { level: 1, name: "Pipeline" });
  return { ...shown, answers };
}

const totals = () => screen.getAllByRole("definition").map((total) => total.textContent);
const column = (stage: string) => within(screen.getByRole("region", { name: stage }));

/** Moves a won deal back one column with the keyboard, and waits to be asked for its new close date. */
async function reopen(extra: Answers = {}) {
  const won: Deal = { ...lost, stage: "Won", probability: 100 };
  const reopened: Deal = { ...newlyOpen, stage: "Negotiation", probability: 75 };
  const shown = await showPipeline([open, won], { "POST deals/2/move": { body: reopened }, ...extra });
  screen.getByRole("group", { name: "Refit" }).focus();
  await shown.user.keyboard("[Space]");
  await screen.findByText("Picked up Refit.");
  await shown.user.keyboard("{ArrowLeft}");
  await screen.findByText("Refit is in Negotiation.");
  shown.answers["GET deals"] = { body: [open, reopened] };
  await shown.user.keyboard("[Space]");
  await screen.findByRole("dialog", { name: "When do you expect to close Refit?" });
  return shown;
}

beforeEach(layOutBoard);

test("the board's totals count open deals only", async () => {
  await showPipeline([open, deal({ id: 3, name: "Blank", stage: "New", value: null }), lost]);
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Open deals",
    "Total value, US dollars",
    "Expected revenue, US dollars",
  ]);
  expect(totals()).toEqual(["2", "$1,000", "$500"]);
});

test("Add deal in a column opens the form at that stage", async () => {
  const { user, sent, answers } = await showPipeline([open], { "POST deals": { status: 201, body: newlyOpen } });
  await user.click(screen.getByRole("button", { name: "Add deal to Negotiation" }));
  await screen.findByRole("dialog", { name: "Add deal" });
  expect(screen.getByLabelText("Stage")).toHaveValue("Negotiation");
  expect(screen.getByLabelText("Probability, %")).toHaveValue("75");

  await user.type(screen.getByLabelText(/^Name/), "Refit");
  answers["GET deals"] = { body: [open, { ...newlyOpen, stage: "Negotiation" }] };
  await user.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await column("Negotiation").findByRole("link", { name: "Refit" })).toBeInTheDocument();
  expect(sent).toEqual([
    { method: "POST", path: "deals", body: { name: "Refit", stage: "Negotiation", probability: 75 } },
  ]);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("reopening a deal updates the totals and saves the new close date", async () => {
  const { user, sent } = await reopen({ "PATCH deals/2": { body: newlyOpen } });
  await user.click(screen.getByRole("button", { name: "Save date" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Expected close")).toHaveAccessibleDescription("Enter a date, or choose Skip."),
  );
  await user.type(screen.getByLabelText("Expected close"), "2031-05-01");
  await user.click(screen.getByRole("button", { name: "Save date" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(sent).toEqual([
    { method: "POST", path: "deals/2/move", body: { stage: "Negotiation", before_deal_id: null } },
    { method: "PATCH", path: "deals/2", body: { close_date: "2031-05-01" } },
  ]);
  expect(totals()).toEqual(["2", "$5,000", "$3,500"]);
});

test("Skip leaves a reopened deal with no close date", async () => {
  const { user, sent } = await reopen();
  await user.click(screen.getByRole("button", { name: "Skip" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(sent.map(({ method }) => method)).toEqual(["POST"]);
  expect(column("Negotiation").getByRole("group", { name: "Refit" })).toHaveTextContent("No close date");
});

test("when the board can't load, it can be tried again", async () => {
  const answers: Answers = { "GET deals": { status: 500 } };
  const { user } = show(<Pipeline />, answers);
  expect(screen.getByRole("status")).toHaveTextContent("Loading the pipeline");
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the pipeline");
  answers["GET deals"] = { body: [open] };
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await column("Proposal").findByRole("link", { name: "Rollout" })).toBeVisible();
});
