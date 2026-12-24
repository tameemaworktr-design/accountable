import {
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  type UniqueIdentifier,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import { memo, useMemo, useState } from "react";
import { Link } from "react-router";
import type { Deal } from "../api/types";
import { columnsOf, type Move } from "../lib/board";
import { isLate, showDate, useToday } from "../lib/dates";
import { money } from "../lib/format";
import { totalsOf } from "../lib/money";
import { closeDateLabel, isOpen, STAGE_STYLE, STAGES, type Stage } from "../lib/stages";
import { Count, LateLabel } from "./ui";

type Order = Record<Stage, number[]>;

const isStage = (id: unknown): id is Stage => STAGES.includes(id as Stage);
const stageOf = (order: Order, id: number) => STAGES.find((stage) => order[stage].includes(id))!;

type Box = Pick<DOMRect, "top" | "left" | "width" | "height">;
type Boxes = { get: (id: UniqueIdentifier) => Box | undefined };

const columnOf = (container: DroppableContainer): Stage | undefined => container.data.current?.sortable?.containerId;
const centerX = (box: Box) => box.left + box.width / 2;
const centerY = (box: Box) => box.top + box.height / 2;

/** The column a card moved with the keyboard is in. Only sideways distance counts, as a column is far taller than a card. */
function nearestColumn(card: Box, boxes: Boxes): Stage | undefined {
  const away = (stage: Stage) => Math.abs(centerX(boxes.get(stage)!) - centerX(card));
  return STAGES.filter((stage) => boxes.get(stage)).sort((a, b) => away(a) - away(b))[0];
}

function columnUnderPointer(args: Parameters<CollisionDetection>[0]): Stage | undefined {
  const under = pointerWithin(args);
  const hit = (under.length ? under : rectIntersection(args))[0];
  if (!hit) return undefined;
  return isStage(hit.id) ? hit.id : columnOf(args.droppableContainers.find(({ id }) => id === hit.id)!);
}

/** The column under the pointer decides the stage, and the nearest card in it decides the place. */
const findPlace: CollisionDetection = (args) => {
  const stage = args.pointerCoordinates
    ? columnUnderPointer(args)
    : nearestColumn(args.collisionRect, args.droppableRects);
  if (!stage) return [];
  const cards = closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter((c) => columnOf(c) === stage),
  });
  return cards.length ? cards : [{ id: stage }];
};

/** Left and Right go to the next column at the same height. Up and Down go one place within the column. */
const arrowKeys: KeyboardCoordinateGetter = (event, { active, context }) => {
  const { collisionRect: card, droppableRects: boxes, droppableContainers, over } = context;
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.code];
  if (!step) return undefined;
  event.preventDefault();
  const stage = card && nearestColumn(card, boxes);
  if (!stage) return undefined;
  if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
    const next = boxes.get(STAGES[STAGES.indexOf(stage) + step] ?? "");
    return next && { x: centerX(next) - card.width / 2, y: card.top };
  }
  const column = droppableContainers
    .getEnabled()
    .filter((container) => columnOf(container) === stage && boxes.get(container.id))
    .map(({ id }) => ({ id, box: boxes.get(id)! }))
    .sort((a, b) => a.box.top - b.box.top);
  const placeOf = (id?: UniqueIdentifier) => column.findIndex((other) => other.id === id);
  const at = placeOf(over?.id) < 0 ? placeOf(active) : placeOf(over?.id);
  const next = at < 0 ? undefined : column[at + step]?.box;
  return next && { x: card.left, y: centerY(next) - card.height / 2 };
};

/** The order with a card placed on another card, or in an empty column. */
function placeOver(order: Order, id: number, over: number | Stage, below: boolean): Order {
  if (over === id) return order;
  const from = stageOf(order, id);
  const to = isStage(over) ? over : stageOf(order, over);
  const rest = order[to].filter((other) => other !== id);
  let at = rest.length;
  if (!isStage(over)) {
    // In its own column a card takes the other's place. In a new one it goes above or below it.
    at = from === to ? order[to].indexOf(over) : rest.indexOf(over) + (below ? 1 : 0);
  } else if (from === to) {
    return order;
  }
  return {
    ...order,
    [from]: order[from].filter((other) => other !== id),
    [to]: [...rest.slice(0, at), id, ...rest.slice(at)],
  };
}

function isBelowMiddle({ active, over }: DragOverEvent): boolean {
  const card = active.rect.current.translated;
  return !!card && !!over && card.top + card.height / 2 > over.rect.top + over.rect.height / 2;
}

export function Board({
  deals,
  onMove,
  onAdd,
}: {
  deals: Deal[];
  onMove: (move: Move) => void;
  onAdd: (stage: Stage) => void;
}) {
  const today = useToday();
  const byId = useMemo(() => new Map(deals.map((deal) => [deal.id, deal])), [deals]);
  const columns = useMemo(() => columnsOf(deals), [deals]);
  const settled = useMemo(
    () => Object.fromEntries(STAGES.map((stage) => [stage, columns[stage].map((deal) => deal.id)])) as Order,
    [columns],
  );
  // While a card is being dragged, where every card would be if it were dropped now
  const [dragging, setDragging] = useState<{ id: number; order: Order } | null>(null);
  const order = dragging?.order ?? settled;
  const held = dragging && byId.get(dragging.id);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: arrowKeys,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  function onDragOver(event: DragOverEvent) {
    const { over } = event;
    if (!over) return;
    const target = over.id as number | Stage;
    const below = isBelowMiddle(event);
    setDragging((now) => {
      if (!now || (isStage(target) ? target : stageOf(now.order, target)) === stageOf(now.order, now.id)) return now;
      return { ...now, order: placeOver(now.order, now.id, target, below) };
    });
  }

  function onDragEnd({ over }: DragEndEvent) {
    setDragging(null);
    if (!dragging || !over) return;
    const { id } = dragging;
    const final = placeOver(dragging.order, id, over.id as number | Stage, false);
    const stage = stageOf(final, id);
    const at = final[stage].indexOf(id);
    if (stage === stageOf(settled, id) && at === settled[stage].indexOf(id)) return;
    onMove({ id, stage, before: final[stage][at + 1] ?? null });
  }

  const nameOf = (id: unknown) => byId.get(id as number)?.name ?? "The deal";
  const placeOf = (id: unknown) => {
    const stage = isStage(id) ? id : stageOf(order, id as number);
    return isStage(id) ? stage : `${stage}, next to ${nameOf(id)}`;
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findPlace}
      onDragStart={({ active }) => setDragging({ id: active.id as number, order: settled })}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragging(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Press Space to pick up this deal, the arrow keys to move it, Space again to drop it, or Escape to cancel.",
        },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
          onDragOver: ({ active, over }) =>
            over && over.id !== active.id ? `${nameOf(active.id)} is in ${placeOf(over.id)}.` : undefined,
          onDragEnd: ({ active }) => `Dropped ${nameOf(active.id)} in ${stageOf(order, active.id as number)}.`,
          onDragCancel: ({ active }) => `${nameOf(active.id)} was put back.`,
        },
      }}
    >
      <div className="grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(182px,1fr))] gap-3 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            deals={columns[stage]}
            ids={order[stage]}
            byId={byId}
            today={today}
            onAdd={onAdd}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {held && (
          <div className="rotate-1 cursor-grabbing rounded-xl bg-raised shadow-lifted">
            <CardBody deal={held} today={today} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  stage,
  deals,
  ids,
  byId,
  today,
  onAdd,
}: {
  stage: Stage;
  /** Counted in the totals. These change when a card is dropped, not while it's being dragged. */
  deals: Deal[];
  ids: number[];
  byId: Map<number, Deal>;
  today: string;
  onAdd: (stage: Stage) => void;
}) {
  const { setNodeRef } = useDroppable({ id: stage });
  const totals = totalsOf(deals);
  const style = STAGE_STYLE[stage];
  return (
    <section ref={setNodeRef} aria-label={stage} className="flex min-h-0 min-w-0 flex-col rounded-2xl bg-column p-1.5">
      <header className={`mb-2 rounded-xl px-3 py-2.5 ${style.solid}`}>
        <h2 className="flex items-center justify-between font-semibold">
          {stage}
          <Count className={style.count}>{totals.count}</Count>
        </h2>
        <p className="figure text-panel font-semibold">{money(totals.value)}</p>
        <p className="figure text-small">
          {isOpen(stage) ? `${money(totals.expected_revenue)} expected` : "total value"}
        </p>
      </header>
      <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
        {/* Positioned, so that text only for screen readers scrolls with its card and doesn't stretch the page */}
        <ul className="relative min-h-10 flex-1 space-y-2 overflow-y-auto [scrollbar-width:thin]">
          {ids.map((id) => {
            const deal = byId.get(id);
            return deal && <Card key={id} deal={deal} today={today} />;
          })}
        </ul>
      </SortableContext>
      <button
        type="button"
        aria-label={`Add deal to ${stage}`}
        onClick={() => onAdd(stage)}
        className="mt-1 flex items-center justify-center gap-1.5 rounded-[10px] p-2 font-medium hover:bg-ink/8"
      >
        <Plus size={16} aria-hidden />
        Add deal
      </button>
    </section>
  );
}

function Card({ deal, today }: { deal: Deal; today: string }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: deal.id,
    attributes: { role: "group", roleDescription: "Deal card" },
  });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={deal.name}
        className={`cursor-grab rounded-xl focus-visible:-outline-offset-2 ${isDragging ? "bg-ink/13 *:invisible" : "bg-surface shadow-soft"}`}
      >
        <CardBody deal={deal} today={today} />
      </div>
    </li>
  );
}

const CardBody = memo(function CardBody({ deal, today }: { deal: Deal; today: string }) {
  return (
    <div className="px-3.5 py-3">
      <h3 className="leading-snug font-semibold break-words">
        <Link to={`/deals/${deal.id}`} draggable={false} className="rounded hover:underline">
          {deal.name}
        </Link>
      </h3>
      <p className="text-small break-words text-quiet">{deal.organization_name ?? "No organization"}</p>
      <p className="figure mt-1 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="font-semibold">{deal.value === null ? "No value" : money(deal.value)}</span>
        <span className="text-small text-quiet">{deal.probability}%</span>
      </p>
      <p className="flex min-h-[22px] items-center justify-between gap-1">
        <span className="figure text-small whitespace-nowrap text-quiet">
          <span className="sr-only">{closeDateLabel(deal.stage)} </span>
          {deal.close_date ? showDate(deal.close_date) : "No close date"}
        </span>
        {isLate(deal, today) && <LateLabel />}
      </p>
    </div>
  );
});
