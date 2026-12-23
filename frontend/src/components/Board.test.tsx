import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Stage } from "../lib/stages";
import { layOutBoard } from "../test/boardLayout";
import { deal, show } from "../test/render";
import { Board } from "./Board";

const deals = [
  deal({ id: 1, name: "Alpha", stage: "New", value: 1000, probability: 10, position: 0 }),
  deal({ id: 2, name: "Bravo", stage: "New", value: 2050, probability: 25, position: 1 }),
  deal({ id: 3, name: "Charlie", stage: "Qualified", value: null, organization_name: "Northwind", position: 0 }),
  deal({ id: 4, name: "Delta", stage: "Negotiation", close_date: "2020-01-05", position: 0 }),
  deal({ id: 5, name: "Echo", stage: "Won", value: 9000, probability: 100, close_date: "2020-01-05", position: 0 }),
];

const column = (stage: Stage) => within(screen.getByRole("region", { name: stage }));
const cardsIn = (stage: Stage) =>
  column(stage)
    .queryAllByRole("group")
    .map((card) => card.getAttribute("aria-label"));
const card = (name: string) => screen.getByRole("group", { name });

function showBoard() {
  const onMove = vi.fn();
  const onAdd = vi.fn();
  return { ...show(<Board deals={deals} onMove={onMove} onAdd={onAdd} />), onMove, onAdd };
}

/** Picks up a card with the keyboard. Each key waits until the board has said what it did. */
async function pickUp(name: string) {
  const board = showBoard();
  const press = async (key: string, announcement: string) => {
    await board.user.keyboard(key);
    expect(await screen.findByText(announcement)).toBeInTheDocument();
  };
  card(name).focus();
  await press("[Space]", `Picked up ${name}.`);
  return { ...board, press };
}

beforeEach(layOutBoard);

test("each deal is a card in its stage's column, in order", () => {
  showBoard();
  expect(cardsIn("New")).toEqual(["Alpha", "Bravo"]);
  expect(cardsIn("Qualified")).toEqual(["Charlie"]);
  expect(cardsIn("Proposal")).toEqual([]);
  expect(cardsIn("Won")).toEqual(["Echo"]);
});

test("open columns show expected revenue, and closed ones only their total", () => {
  showBoard();
  const heading = (stage: Stage) => column(stage).getByRole("banner", { hidden: true }).textContent;
  expect(heading("New")).toBe("New2$3,050$613 expected");
  expect(heading("Won")).toBe("Won1$9,000total value");
  expect(heading("Lost")).toBe("Lost0$0total value");
});

test("a card shows the deal's details and links to its page", () => {
  showBoard();
  expect(screen.getByRole("link", { name: "Bravo" })).toHaveAttribute("href", "/deals/2");
  expect(card("Bravo")).toHaveTextContent("No organization$2,05025%Expected close 1 Feb 2030");
  expect(card("Charlie")).toHaveTextContent("NorthwindNo value");
});

test("only an open deal past its close date is late", () => {
  showBoard();
  expect(within(card("Delta")).getByText("Late")).toBeVisible();
  expect(within(card("Echo")).queryByText("Late")).not.toBeInTheDocument();
  expect(card("Echo")).toHaveTextContent("Closed 5 Jan 2020");
});

test("each column can add a deal at its own stage", async () => {
  const { user, onAdd } = showBoard();
  await user.click(screen.getByRole("button", { name: "Add deal to Proposal" }));
  expect(onAdd).toHaveBeenCalledExactlyOnceWith("Proposal");
});

test("Down moves a card one place within its column", async () => {
  const { press, onMove } = await pickUp("Alpha");
  await press("{ArrowDown}", "Alpha is in New, next to Bravo.");
  await press("[Space]", "Dropped Alpha in New.");
  expect(onMove).toHaveBeenCalledExactlyOnceWith({ id: 1, stage: "New", before: null });
});

test("Up moves a card one place within its column", async () => {
  const { press, onMove } = await pickUp("Bravo");
  await press("{ArrowUp}", "Bravo is in New, next to Alpha.");
  await press("[Space]", "Dropped Bravo in New.");
  expect(onMove).toHaveBeenCalledExactlyOnceWith({ id: 2, stage: "New", before: 1 });
});

test("Right moves a card to the next column, and its totals wait for the drop", async () => {
  const { press, onMove } = await pickUp("Alpha");
  await press("{ArrowRight}", "Alpha is in Qualified, next to Charlie.");
  expect(cardsIn("Qualified")).toEqual(["Alpha", "Charlie"]);
  expect(column("New").getByText("$3,050")).toBeVisible();
  await press("[Space]", "Dropped Alpha in Qualified.");
  expect(onMove).toHaveBeenCalledExactlyOnceWith({ id: 1, stage: "Qualified", before: 3 });
});

test("Left moves a card into an empty column", async () => {
  const { press, onMove } = await pickUp("Delta");
  await press("{ArrowLeft}", "Delta is in Proposal.");
  await press("[Space]", "Dropped Delta in Proposal.");
  expect(onMove).toHaveBeenCalledExactlyOnceWith({ id: 4, stage: "Proposal", before: null });
});

test("Escape puts a card back", async () => {
  const { press, onMove } = await pickUp("Alpha");
  await press("{ArrowRight}", "Alpha is in Qualified, next to Charlie.");
  await press("{Escape}", "Alpha was put back.");
  expect(cardsIn("New")).toEqual(["Alpha", "Bravo"]);
  expect(cardsIn("Qualified")).toEqual(["Charlie"]);
  expect(onMove).not.toHaveBeenCalled();
});

test("a card dropped where it started isn't moved, even after a key that leads nowhere", async () => {
  const { user, press, onMove } = await pickUp("Alpha");
  await user.keyboard("{ArrowLeft}{ArrowUp}x");
  await press("[Space]", "Dropped Alpha in New.");
  expect(onMove).not.toHaveBeenCalled();
});

test("a card can be dragged with the pointer below another one", async () => {
  const { onMove } = showBoard();
  const pointer = (clientX: number, clientY: number) => ({ clientX, clientY, isPrimary: true, button: 0 });
  fireEvent.pointerDown(card("Alpha"), pointer(100, 140));
  fireEvent.pointerMove(document, pointer(110, 150));
  await screen.findByText("Picked up Alpha.");
  fireEvent.pointerMove(document, pointer(300, 260));
  await waitFor(() => expect(cardsIn("Qualified")).toEqual(["Charlie", "Alpha"]));
  fireEvent.pointerUp(document, pointer(300, 260));
  await waitFor(() => expect(onMove).toHaveBeenCalledExactlyOnceWith({ id: 1, stage: "Qualified", before: null }));
});
