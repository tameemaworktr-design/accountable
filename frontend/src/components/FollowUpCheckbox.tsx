import { Check } from "lucide-react";
import { toast } from "sonner";
import { explain } from "../api/client";
import { useSave } from "../api/queries";
import type { Activity } from "../api/types";

/** Marks a follow-up done, with a message that offers to undo it, or reopens a done one. */
export function FollowUpCheckbox({ activity }: { activity: Activity }) {
  const save = useSave<Activity>();

  async function mark(done: boolean, undoing = false) {
    try {
      await save.mutateAsync({ kind: "activities", id: activity.id, fields: { done } });
    } catch (error) {
      toast.error(explain("Couldn't save the follow-up.", error));
      return;
    }
    if (undoing) return;
    const undo = { action: { label: "Undo", onClick: () => mark(!done, true) } };
    toast.success(done ? "Follow-up marked done" : "Follow-up reopened", undo);
  }

  // Shown as it will be while the change is being saved
  const checked = save.isPending ? !activity.done : activity.done;
  return (
    <span className="relative inline-flex size-5 shrink-0">
      <input
        type="checkbox"
        aria-label={`Done: ${activity.description}`}
        checked={checked}
        disabled={save.isPending}
        onChange={(event) => mark(event.target.checked)}
        className="size-5 appearance-none rounded-md border-[1.5px] border-outline bg-white checked:border-green-deep checked:bg-green-deep hover:bg-green-tint checked:hover:bg-green-deep"
      />
      {checked && (
        <Check
          size={14}
          strokeWidth={3}
          aria-hidden
          className="pointer-events-none absolute inset-0 m-auto text-white"
        />
      )}
    </span>
  );
}
