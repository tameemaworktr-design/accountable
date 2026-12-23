import { useRef } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useRecords, useSave } from "../api/queries";
import type { Contact, Deal, Organization } from "../api/types";
import { useToday } from "../lib/dates";
import { chooseStage, closeDateLabel, isOpen, type Stage, type StageFields, STAGES, USUAL_PROBABILITY } from "../lib/stages";
import { changedOnly, filledIn, FormDialog, SelectField, TextField } from "./FormDialog";
import { FormLoader, idOrBlank, RecordOptions } from "./linked";
import { nameRule } from "./OrganizationForm";

interface Props {
  deal?: Deal;
  /** What a new deal starts with, such as the stage of the column it's added in. */
  start?: { organization_id?: number | null; contact_id?: number; stage?: Stage };
  onClose: () => void;
}

export function DealForm(props: Props) {
  const organizations = useRecords("organizations");
  const contacts = useRecords("contacts");
  return (
    <FormLoader queries={[organizations, contacts]} onClose={props.onClose}>
      {() => <Form {...props} organizations={organizations.data!} contacts={contacts.data!} />}
    </FormLoader>
  );
}

/** "$48,000" and "48000" both mean 48000. Anything else that isn't whole dollars is NaN. */
function toDollars(typed: string): number | "" {
  const digits = typed.replace(/[$,\s]/g, "");
  if (digits === "") return "";
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
}

const isWhole = (typed: string, most: number) => /^\d+$/.test(typed.trim()) && Number(typed) <= most;

function Form({ deal, start, organizations, contacts, onClose }: Props & { organizations: Organization[]; contacts: Contact[] }) {
  const today = useToday();
  const firstStage = start?.stage ?? "New";
  const saved: StageFields | null = deal
    ? { stage: deal.stage, probability: String(deal.probability), close_date: deal.close_date ?? "" }
    : null;
  const form = useForm({
    defaultValues: {
      name: deal?.name ?? "",
      organization_id: String((deal ? deal.organization_id : start?.organization_id) ?? ""),
      contact_id: String((deal ? deal.contact_id : start?.contact_id) ?? ""),
      value: deal?.value?.toLocaleString("en-US") ?? "",
      ...(saved ?? {
        stage: firstStage,
        probability: String(USUAL_PROBABILITY[firstStage]),
        close_date: isOpen(firstStage) ? "" : today,
      }),
    },
  });
  const { errors, dirtyFields } = form.formState;
  const save = useSave<Deal>();
  const stage = form.watch("stage");
  const open = isOpen(stage);
  const expectedClose = useRef("");

  // The stage box has already changed when this runs, so `stage` is still the one before
  function onStageChosen(next: Stage) {
    if (open) expectedClose.current = form.getValues("close_date");
    const fields = chooseStage(saved, expectedClose.current, next, today);
    for (const field of ["probability", "close_date"] as const) {
      form.setValue(field, fields[field], { shouldDirty: true });
      form.clearErrors(field);
    }
  }

  function onContactChosen(id: string) {
    const contact = contacts.find((choice) => String(choice.id) === id);
    if (contact?.organization_id && form.getValues("organization_id") === "") {
      form.setValue("organization_id", String(contact.organization_id), { shouldDirty: true });
    }
  }

  return (
    <FormDialog
      title={deal ? "Edit deal" : "Add deal"}
      form={form}
      saveLabel="Save deal"
      failure="Couldn't save the deal."
      onClose={onClose}
      onSave={async (values) => {
        const typed: Record<string, unknown> = {
          ...values,
          organization_id: idOrBlank(values.organization_id),
          contact_id: idOrBlank(values.contact_id),
          value: toDollars(values.value),
          probability: Number(values.probability),
        };
        // A won or lost deal's probability is fixed, so it's never sent
        if (!isOpen(values.stage)) delete typed.probability;
        // With a new stage, the probability and date on screen are the ones the user expects to be saved
        const changed = dirtyFields.stage ? { ...dirtyFields, probability: true, close_date: true } : dirtyFields;
        const fields = deal ? changedOnly(typed, changed) : filledIn(typed);
        await save.mutateAsync({ kind: "deals", id: deal?.id, fields });
        toast.success("Deal saved");
      }}
    >
      <TextField wide label="Name" required error={errors.name?.message} {...form.register("name", nameRule)} />
      <SelectField
        label="Main contact"
        error={errors.contact_id?.message}
        {...form.register("contact_id", { onChange: (event) => onContactChosen(event.target.value) })}
      >
        <option value="">No main contact</option>
        <RecordOptions records={contacts} />
      </SelectField>
      <SelectField label="Organization" error={errors.organization_id?.message} {...form.register("organization_id")}>
        <option value="">No organization</option>
        <RecordOptions records={organizations} />
      </SelectField>
      <SelectField
        label="Stage"
        error={errors.stage?.message}
        {...form.register("stage", { onChange: (event) => onStageChosen(event.target.value as Stage) })}
      >
        {STAGES.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </SelectField>
      <TextField
        label="Probability, %"
        inputMode="numeric"
        className="figure"
        readOnly={!open}
        hint={open ? undefined : `A deal at ${stage} is always ${USUAL_PROBABILITY[stage]}%.`}
        error={errors.probability?.message}
        {...form.register("probability", {
          validate: (typed) => isWhole(typed, 100) || "Enter a whole number from 0 to 100.",
        })}
      />
      <TextField
        label="Value, US dollars"
        inputMode="numeric"
        className="figure"
        placeholder="48,000"
        error={errors.value?.message}
        {...form.register("value", {
          validate: (typed) => {
            const dollars = toDollars(typed);
            return dollars === "" || dollars <= 1_000_000_000 || "Enter whole dollars, from 0 to 1,000,000,000.";
          },
        })}
      />
      <TextField
        label={closeDateLabel(stage)}
        type="date"
        className="figure"
        max={open ? undefined : today}
        hint={open && deal && !isOpen(deal.stage) ? "This reopens the deal. Enter a new date, or leave it blank." : undefined}
        error={errors.close_date?.message}
        {...form.register("close_date", {
          validate: (date) => {
            if (open) return true;
            if (date === "") return "Enter the date this deal closed.";
            // Left as it was saved, it's fine even if this computer's date has gone back since
            if (stage === saved?.stage && date === saved.close_date) return true;
            return date <= today || "The date a deal closed can't be in the future.";
          },
        })}
      />
    </FormDialog>
  );
}
