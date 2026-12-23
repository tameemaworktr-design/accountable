import type { Deal } from "../api/types";
import { totalsOf } from "./money";
import { isOpen, STAGES, type Stage, USUAL_PROBABILITY } from "./stages";

export interface Move {
  id: number;
  stage: Stage;
  /** The card it goes above, or null for the end of the column. */
  before: number | null;
}

export type Columns = Record<Stage, Deal[]>;

export function columnsOf(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((stage) => [stage, [] as Deal[]])) as Columns;
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const stage of STAGES) columns[stage].sort((a, b) => a.position - b.position);
  return columns;
}

/** The board as it looks straight after a move, before the backend answers. */
export function applyMove(deals: Deal[], move: Move, today: string): Deal[] {
  const moving = deals.find((deal) => deal.id === move.id);
  if (!moving) return deals;
  let moved = moving;
  if (moving.stage !== move.stage) {
    const keepsDate = isOpen(moving.stage) && isOpen(move.stage);
    moved = {
      ...moving,
      stage: move.stage,
      probability: USUAL_PROBABILITY[move.stage],
      close_date: keepsDate ? moving.close_date : isOpen(move.stage) ? null : today,
    };
  }
  const columns = columnsOf(deals.filter((deal) => deal.id !== move.id));
  const target = columns[move.stage];
  const at = move.before === null ? -1 : target.findIndex((deal) => deal.id === move.before);
  target.splice(at < 0 ? target.length : at, 0, moved);
  // Cards that haven't moved stay the same objects, so they aren't drawn again
  return STAGES.flatMap((stage) =>
    columns[stage].map((deal, position) => (deal.position === position ? deal : { ...deal, position })),
  );
}

export const openTotals = (deals: Deal[]) => totalsOf(deals.filter((deal) => isOpen(deal.stage)));
