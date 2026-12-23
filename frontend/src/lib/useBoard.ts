import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { explain, request } from "../api/client";
import { useRefreshEverything } from "../api/queries";
import type { Deal } from "../api/types";
import { applyMove, type Move } from "./board";
import { useToday } from "./dates";
import { isOpen } from "./stages";

/**
 * The deals on the board. A move shows at once, then is saved. Moves are saved one at a time, in
 * order. The query cache holds only what has been saved, so when a save fails, dropping the
 * unsaved moves puts the cards and totals back. A new close date is asked for once every move is
 * saved, as a later one may have closed the deal again.
 */
export function useBoard(saved: Deal[]) {
  const client = useQueryClient();
  const refresh = useRefreshEverything();
  const today = useToday();
  const waiting = useRef<Move[]>([]);
  const saving = useRef(false);
  const latest = useRef<Deal[] | null>(null);
  const [unsaved, setUnsaved] = useState<Deal[] | null>(null);
  const [reopened, setReopened] = useState<Deal[]>([]);

  function show(deals: Deal[] | null) {
    latest.current = deals;
    setUnsaved(deals);
  }

  async function save() {
    saving.current = true;
    const nowOpen = new Map<number, Deal>();
    for (let move = waiting.current.shift(); move; move = waiting.current.shift()) {
      const { id, stage, before } = move;
      const previous = client.getQueryData<Deal[]>(["deals"])?.find((deal) => deal.id === id);
      try {
        const answer = await request<Deal>("POST", `deals/${id}/move`, { stage, before_deal_id: before });
        await client.cancelQueries({ queryKey: ["deals"], exact: true });
        client.setQueryData<Deal[]>(["deals"], (deals = []) =>
          applyMove(deals, move, today).map((deal) => (deal.id === id ? answer : deal)),
        );
        if (!isOpen(stage)) nowOpen.delete(id);
        else if (previous && !isOpen(previous.stage)) nowOpen.set(id, answer);
      } catch (error) {
        waiting.current = [];
        toast.error(explain("Couldn't move the deal, so it's back where it was.", error));
      }
    }
    saving.current = false;
    show(null);
    if (nowOpen.size > 0)
      setReopened((asking) => [...asking.filter(({ id }) => !nowOpen.has(id)), ...nowOpen.values()]);
    void refresh();
  }

  function move(next: Move) {
    show(applyMove(latest.current ?? saved, next, today));
    waiting.current.push(next);
    if (!saving.current) void save();
  }

  return {
    deals: unsaved ?? saved,
    move,
    reopened: reopened[0],
    dismissReopened: () => setReopened((asking) => asking.slice(1)),
  };
}
