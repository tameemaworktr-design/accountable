import { toast } from "sonner";
import { explain } from "../api/client";
import { useDelete, useDeleteImpact } from "../api/queries";
import type { ContactImpact, DealImpact, Impacts, Kind, OrganizationImpact } from "../api/types";
import { count } from "../lib/format";
import { Confirm } from "./dialogs";
import { Button } from "./ui";

export const NOUN = { organizations: "organization", contacts: "contact", deals: "deal" } as const;

const entries = (number: number) => count(number, "timeline entry", "timeline entries");
const isKept = (number: number) => (number === 1 ? "is" : "are");

function organizationEffects({ contacts, deals }: OrganizationImpact): string[] {
  const kept = [contacts > 0 && count(contacts, "contact"), deals > 0 && count(deals, "deal")].filter(Boolean);
  if (kept.length === 0) return ["It has no contacts or deals."];
  return [`Its ${kept.join(" and ")} will be kept, with no organization.`];
}

function activityEffects({ activities_kept, activities_deleted }: DealImpact, linkedTo: string): string[] {
  return [
    activities_kept > 0 &&
      `${entries(activities_kept)} that ${isKept(activities_kept)} also on ${linkedTo} will be kept.`,
    activities_deleted > 0 && `${entries(activities_deleted)} will be deleted.`,
  ].filter((line) => line !== false);
}

/** What will happen to the linked records, with real counts. */
export function effects<K extends Kind>(kind: K, impact: Impacts[K]): string[] {
  if (kind === "organizations") return organizationEffects(impact as OrganizationImpact);
  if (kind === "deals") {
    return [
      "Its organization and main contact aren't affected.",
      ...activityEffects(impact as DealImpact, "a contact's timeline"),
    ];
  }
  const { deals } = impact as ContactImpact;
  return [
    deals > 0
      ? `Their ${count(deals, "deal")} will be kept, with no main contact.`
      : "They aren't the main contact for any deals.",
    ...activityEffects(impact as ContactImpact, "a deal's timeline"),
  ];
}

export function DeleteDialog<K extends Kind>({
  kind,
  record,
  onDeleted,
  onClose,
}: {
  kind: K;
  record: { id: number; name: string };
  onDeleted?: () => void;
  onClose: () => void;
}) {
  const impact = useDeleteImpact(kind, record.id);
  const remove = useDelete();
  const noun = NOUN[kind];

  async function confirm() {
    try {
      await remove.mutateAsync({ kind, id: record.id });
    } catch (error) {
      toast.error(explain(`Couldn't delete the ${noun}.`, error));
      return;
    }
    toast.success(`${noun[0]!.toUpperCase()}${noun.slice(1)} deleted`);
    onClose();
    onDeleted?.();
  }

  return (
    <Confirm
      title={`Delete ${record.name}?`}
      action="Delete"
      ready={impact.isSuccess}
      onConfirm={confirm}
      onClose={onClose}
    >
      {impact.isSuccess && (
        <div className="space-y-1.5">
          {effects(kind, impact.data).map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p>This can't be undone.</p>
        </div>
      )}
      {impact.isPending && <p>Checking what's linked to it</p>}
      {impact.isError && (
        <div role="alert" className="space-y-3">
          <p>{explain("Couldn't check what's linked to it.", impact.error)}</p>
          <Button onClick={() => impact.refetch()}>Try again</Button>
        </div>
      )}
    </Confirm>
  );
}
