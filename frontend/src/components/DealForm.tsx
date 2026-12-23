import { useState } from "react";
import { type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useRecords, useSave } from "../api/queries";
import type { Contact, Deal, Organization } from "../api/types";
import { useToday } from "../lib/dates";
import {
  chooseStage,
  closeDateLabel,
  isOpen,
  type Stage,
  type StageFields,
  STAGES,
  USUAL_PROBABILITY,
} from "../lib/stages";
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

/** The saved deal's stage and the fields that follow from it, or null when adding a deal. */
const savedStageFields = (deal?: Deal): StageFields | null =>
  deal ? { stage: deal.stage, probability: String(deal.probability), close_date: deal.close_date ?? "" } : null;

const newStageFields = (stage: Stage, today: string): StageFields => ({
  stage,
  probability: String(USUAL_PROBABILITY[stage]),
  close_date: isOpen(stage) ? "" : today,
});

function startingValues({ deal, start }: Pick<Props, "deal" | "start">, today: string) {
  const links = deal ?? start;
  return {
    name: deal?.name ?? "",
    organization_id: String(links?.organization_id ?? ""),
    contact_id: String(links?.contact_id ?? ""),
    value: deal?.value?.toLocaleString("en-US") ?? "",
    ...(savedStageFields(deal) ?? newStageFields(start?.stage ?? "New", today)),
  };
}

type DealValues = ReturnType<typeof startingValues>;
type DealFormMethods = UseFormReturn<DealValues>;

/** The form's values as the backend expects them. */
function toRecord(values: DealValues): Record<string, unknown> {
  const { probability, ...rest } = values;
  return {
    ...rest,
    organization_id: idOrBlank(values.organization_id),
    contact_id: idOrBlank(values.contact_id),
    value: toDollars(values.value),
    // A won or lost deal's probability is fixed, so it's never sent
    ...(isOpen(values.stage) && { probability: Number(probability) }),
  };
}

function Form({
  deal,
  start,
  organizations,
  contacts,
  onClose,
}: Props & { organizations: Organization[]; contacts: Contact[] }) {
  const today = useToday();
  const saved = savedStageFields(deal);
  const form = useForm({ defaultValues: startingValues({ deal, start }, today) });
  const { errors, dirtyFields } = form.formState;
  const save = useSave<Deal>();
  const stage = useWatch({ control: form.control, name: "stage" });

  return (
    <FormDialog
      title={deal ? "Edit deal" : "Add deal"}
      form={form}
      saveLabel="Save deal"
      failure="Couldn't save the deal."
      onClose={onClose}
      onSave={async (values) => {
        const typed = toRecord(values);
        // With a new stage, the probability and date on screen are the ones the user expects to be saved
        const changed = dirtyFields.stage ? { ...dirtyFields, probability: true, close_date: true } : dirtyFields;
        const fields = deal ? changedOnly(typed, changed) : filledIn(typed);
        await save.mutateAsync({ kind: "deals", id: deal?.id, fields });
        toast.success("Deal saved");
      }}
    >
      <TextField wide label="Name" required error={errors.name?.message} {...form.register("name", nameRule)} />
      <LinkFields form={form} organizations={organizations} contacts={contacts} />
      <StageField form={form} stage={stage} saved={saved} today={today} />
      <ProbabilityField form={form} stage={stage} />
      <ValueField form={form} />
      <CloseDateField form={form} stage={stage} saved={saved} today={today} />
    </FormDialog>
  );
}

/** The deal's main contact and organization. */
function LinkFields({
  form,
  organizations,
  contacts,
}: {
  form: DealFormMethods;
  organizations: Organization[];
  contacts: Contact[];
}) {
  const { errors } = form.formState;

  function onContactChosen(id: string) {
    const contact = contacts.find((choice) => String(choice.id) === id);
    if (contact?.organization_id && form.getValues("organization_id") === "") {
      form.setValue("organization_id", String(contact.organization_id), { shouldDirty: true });
    }
  }

  return (
    <>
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
    </>
  );
}

interface StageFieldProps {
  form: DealFormMethods;
  /** The stage chosen in the form. */
  stage: Stage;
  saved: StageFields | null;
  today: string;
}

/** Choosing a stage also fills in the probability and close date that go with it. */
function StageField({ form, stage, saved, today }: StageFieldProps) {
  const [expectedClose, setExpectedClose] = useState("");

  // The stage box has already changed when this runs, but `stage` is still the one before
  function onStageChosen(next: Stage) {
    const lastExpected = isOpen(stage) ? form.getValues("close_date") : expectedClose;
    setExpectedClose(lastExpected);
    const fields = chooseStage(saved, lastExpected, next, today);
    for (const field of ["probability", "close_date"] as const) {
      form.setValue(field, fields[field], { shouldDirty: true });
      form.clearErrors(field);
    }
  }

  return (
    <SelectField
      label="Stage"
      error={form.formState.errors.stage?.message}
      {...form.register("stage", { onChange: (event) => onStageChosen(event.target.value as Stage) })}
    >
      {STAGES.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </SelectField>
  );
}

function ProbabilityField({ form, stage }: Pick<StageFieldProps, "form" | "stage">) {
  const open = isOpen(stage);
  return (
    <TextField
      label="Probability, %"
      inputMode="numeric"
      className="figure"
      readOnly={!open}
      hint={open ? undefined : `A deal at ${stage} is always ${USUAL_PROBABILITY[stage]}%.`}
      error={form.formState.errors.probability?.message}
      {...form.register("probability", {
        validate: (typed) => isWhole(typed, 100) || "Enter a whole number from 0 to 100.",
      })}
    />
  );
}

function ValueField({ form }: { form: DealFormMethods }) {
  return (
    <TextField
      label="Value, US dollars"
      inputMode="numeric"
      className="figure"
      placeholder="48,000"
      error={form.formState.errors.value?.message}
      {...form.register("value", {
        validate: (typed) => {
          const dollars = toDollars(typed);
          return dollars === "" || dollars <= 1_000_000_000 || "Enter whole dollars, from 0 to 1,000,000,000.";
        },
      })}
    />
  );
}

function CloseDateField({ form, stage, saved, today }: StageFieldProps) {
  const open = isOpen(stage);
  const reopening = open && saved && !isOpen(saved.stage);

  function checkCloseDate(date: string) {
    if (open) return true;
    if (date === "") return "Enter the date this deal closed.";
    // Left as it was saved, it's fine even if this computer's date has gone back since
    if (stage === saved?.stage && date === saved.close_date) return true;
    return date <= today || "The date a deal closed can't be in the future.";
  }

  return (
    <TextField
      label={closeDateLabel(stage)}
      type="date"
      className="figure"
      max={open ? undefined : today}
      hint={reopening ? "This reopens the deal. Enter a new date, or leave it blank." : undefined}
      error={form.formState.errors.close_date?.message}
      {...form.register("close_date", { validate: checkCloseDate })}
    />
  );
}
