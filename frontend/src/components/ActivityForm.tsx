import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { type TimelineOf, useSave } from "../api/queries";
import type { Activity, LoggedType } from "../api/types";
import { fromLocalInput, toLocalInput } from "../lib/dates";
import { changedOnly, filledIn, FormDialog, SelectField, TextArea, TextField } from "./FormDialog";
import { ACTIVITY_NAME } from "./ui";

function startingValues(activity?: Activity) {
  return {
    type: (activity?.type ?? "note") as LoggedType,
    happened_at: toLocalInput(activity?.happened_at ?? new Date()),
    description: activity?.description ?? "",
    follow_up_date: activity?.follow_up_date ?? "",
    done: activity?.done ?? false,
  };
}

/** Logs an activity on a contact or deal, or edits one. */
export function ActivityForm({ activity, of, onClose }: { activity?: Activity; of: TimelineOf; onClose: () => void }) {
  const form = useForm({ defaultValues: startingValues(activity) });
  const { errors, dirtyFields } = form.formState;
  const followUp = useWatch({ control: form.control, name: "follow_up_date" });
  const save = useSave<Activity>();
  return (
    <FormDialog
      title={activity ? "Edit activity" : "Log activity"}
      form={form}
      saveLabel="Save activity"
      failure="Couldn't save the activity."
      onClose={onClose}
      onSave={async (values) => {
        const typed: Record<string, unknown> = { ...values, happened_at: fromLocalInput(values.happened_at) };
        // Left as it was, a new activity happened at the moment it's saved, to the second
        if (!activity && !dirtyFields.happened_at) delete typed.happened_at;
        const fields = activity ? changedOnly(typed, dirtyFields) : { ...filledIn(typed), ...of };
        await save.mutateAsync({ kind: "activities", id: activity?.id, fields });
        toast.success("Activity saved");
      }}
    >
      <SelectField label="Type" error={errors.type?.message} {...form.register("type")}>
        {(["note", "call", "email"] as const).map((type) => (
          <option key={type} value={type}>
            {ACTIVITY_NAME[type]}
          </option>
        ))}
      </SelectField>
      <TextField
        label="When it happened"
        type="datetime-local"
        className="figure"
        error={errors.happened_at?.message}
        {...form.register("happened_at", {
          validate: (local) => {
            if (local === "") return "Enter when this happened.";
            return (
              new Date(local) <= new Date() || "This can't be in the future. Use a follow-up date for what's next."
            );
          },
        })}
      />
      <TextArea
        wide
        label="Description"
        required
        error={errors.description?.message}
        {...form.register("description", { validate: (text) => text.trim() !== "" || "Enter a description." })}
      />
      <TextField
        label="Follow-up date"
        type="date"
        className="figure"
        error={errors.follow_up_date?.message}
        {...form.register("follow_up_date")}
      />
      {followUp && (
        <label className="flex items-center gap-2.5 self-end pb-2">
          <input type="checkbox" className="size-5 accent-green-deep" {...form.register("done")} />
          Follow-up is done
        </label>
      )}
    </FormDialog>
  );
}
