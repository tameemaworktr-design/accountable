import { vi } from "vitest";
import { STAGES, type Stage } from "../lib/stages";

const COLUMN = { width: 200, height: 600 };
const CARD = { width: 180, height: 80, spacing: 100, firstTop: 100 };

function columnBox(column: Element): DOMRect {
  const place = STAGES.indexOf(column.getAttribute("aria-label") as Stage);
  return new DOMRect(place * COLUMN.width, 0, COLUMN.width, COLUMN.height);
}

function cardBox(card: Element): DOMRect {
  const place = [...card.parentElement!.children].indexOf(card);
  const left = columnBox(card.closest("section")!).left + (COLUMN.width - CARD.width) / 2;
  return new DOMRect(left, CARD.firstTop + place * CARD.spacing, CARD.width, CARD.height);
}

function boxOf(element: Element): DOMRect {
  const card = element.closest("section li");
  if (card) return cardBox(card);
  if (element.matches("section")) return columnBox(element);
  // The copy of a card that follows a drag is placed by its own style
  const floating = element.closest<HTMLElement>('[style*="position: fixed"]')?.style;
  if (!floating) return new DOMRect();
  const [left, top, width, height] = [floating.left, floating.top, floating.width, floating.height].map(parseFloat);
  return new DOMRect(left, top, width, height);
}

/** Gives the pipeline board's columns and cards a size and place, which jsdom doesn't work out. */
export function layOutBoard() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return boxOf(this);
  });
}
