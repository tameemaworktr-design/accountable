import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { explain } from "../api/client";
import { type TimelineOf, useDelete, useTimeline } from "../api/queries";
import type { Activity } from "../api/types";
import { dueState, showDate, showMoment, useToday } from "../lib/dates";
import { ActivityForm } from "./ActivityForm";
import { Confirm } from "./dialogs";
import { FollowUpCheckbox } from "./FollowUpCheckbox";
import {
  ACTIVITY_NAME,
  ActivityLabel,
  Button,
  DueTodayLabel,
  Empty,
  IconButton,
  Loaded,
  OverdueLabel,
  Panel,
  TextLink,
} from "./ui";

/** Everything that has happened with a contact or deal, with a button to log more. */
export function TimelinePanel({ of }: { of: TimelineOf }) {
  const timeline = useTimeline(of);
  const [logging, setLogging] = useState(false);
  return (
    <Panel
      title="Timeline"
      tools={
        <Button look="main" className="-my-1.5" onClick={() => setLogging(true)}>
          <Plus size={18} aria-hidden />
          Log activity
        </Button>
      }
    >
      <Loaded query={timeline} what="the timeline">
        {(entries) => <Timeline entries={entries} of={of} />}
      </Loaded>
      {logging && <ActivityForm of={of} onClose={() => setLogging(false)} />}
    </Panel>
  );
}

export function Timeline({ entries, of }: { entries: Activity[]; of: TimelineOf }) {
  const today = useToday();
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const newestFirst = [...entries].sort((a, b) => b.happened_at.localeCompare(a.happened_at) || b.id - a.id);

  if (entries.length === 0) return <Empty>Nothing has been logged yet.</Empty>;
  return (
    <>
      <ol aria-label="Timeline" className="-mx-2.5">
        {newestFirst.map((entry) => (
          <li
            key={entry.id}
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 rounded-[10px] px-2.5 py-2.5 hover:bg-hover"
          >
            <ActivityLabel type={entry.type} />
            <div className="min-w-0">
              <p className="break-words whitespace-pre-line">{entry.description}</p>
              <LinkedTo entry={entry} of={of} />
              <Authors entry={entry} />
              {entry.follow_up_date && (
                <div className="mt-1.5 flex items-center gap-2 text-small">
                  <FollowUpCheckbox activity={entry} />
                  <span className={entry.done ? "text-quiet" : ""}>
                    {entry.done ? "Followed up, due" : "Follow up by"}{" "}
                    <span className="figure">{showDate(entry.follow_up_date)}</span>
                  </span>
                  {!entry.done && dueState(entry.follow_up_date, today) === "overdue" && <OverdueLabel />}
                  {!entry.done && dueState(entry.follow_up_date, today) === "today" && <DueTodayLabel />}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1">
              <time dateTime={entry.happened_at} className="figure text-small whitespace-nowrap text-quiet">
                {showMoment(entry.happened_at)}
              </time>
              <span className="-my-1 flex w-16 justify-end">
                {entry.type !== "stage_change" && (
                  <>
                    <IconButton label={`Edit ${entry.type}: ${entry.description}`} onClick={() => setEditing(entry)}>
                      <Pencil size={15} aria-hidden />
                    </IconButton>
                    <IconButton label={`Delete ${entry.type}: ${entry.description}`} onClick={() => setDeleting(entry)}>
                      <Trash2 size={15} aria-hidden />
                    </IconButton>
                  </>
                )}
              </span>
            </div>
          </li>
        ))}
      </ol>
      {editing && <ActivityForm activity={editing} of={of} onClose={() => setEditing(null)} />}
      {deleting && <DeleteActivity activity={deleting} onClose={() => setDeleting(null)} />}
    </>
  );
}

function Authors({ entry: { added_by, changed_by } }: { entry: Activity }) {
  return (
    <p className="text-small break-words text-quiet">
      Added by {added_by}
      {changed_by !== added_by && `, changed by ${changed_by}`}
    </p>
  );
}

/** The other record an entry belongs to: the deal on a contact's timeline, or the contact on a deal's. */
function LinkedTo({ entry, of }: { entry: Activity; of: TimelineOf }) {
  if ("deal_id" in of) {
    return (
      entry.contact_id && (
        <TextLink to={`/contacts/${entry.contact_id}`} className="text-small">
          {entry.contact_name}
        </TextLink>
      )
    );
  }
  return <DealLink entry={entry} />;
}

export function DealLink({ entry }: { entry: Activity }) {
  if (entry.deal_id)
    return (
      <TextLink to={`/deals/${entry.deal_id}`} className="text-small">
        {entry.deal_name}
      </TextLink>
    );
  return (
    entry.deleted_deal_name && (
      <span className="text-small break-words text-quiet">{entry.deleted_deal_name} (deleted deal)</span>
    )
  );
}

function DeleteActivity({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const remove = useDelete();
  const noun = ACTIVITY_NAME[activity.type].toLowerCase();
  const on = [activity.contact_name, activity.deal_name].filter(Boolean).join(" and ");

  async function confirm() {
    try {
      await remove.mutateAsync({ kind: "activities", id: activity.id });
    } catch (error) {
      toast.error(explain("Couldn't delete the activity.", error));
      return;
    }
    toast.success("Activity deleted");
    onClose();
  }

  return (
    <Confirm title={`Delete this ${noun}?`} action="Delete" onConfirm={confirm} onClose={onClose}>
      <p>
        "{activity.description}" will be removed from the timeline of {on}. This can't be undone.
      </p>
    </Confirm>
  );
}
