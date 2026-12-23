import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useRecords, useSave } from "../api/queries";
import type { Contact, Organization } from "../api/types";
import { changedOnly, filledIn, FormDialog, SelectField, TextField } from "./FormDialog";
import { FormLoader, idOrBlank, RecordOptions } from "./linked";
import { nameRule } from "./OrganizationForm";

interface Props {
  contact?: Contact;
  /** Filled in when adding from an organization's page. */
  organizationId?: number;
  onClose: () => void;
}

export function ContactForm(props: Props) {
  const organizations = useRecords("organizations");
  return (
    <FormLoader queries={[organizations]} onClose={props.onClose}>
      {() => <Form {...props} organizations={organizations.data!} />}
    </FormLoader>
  );
}

function startingValues(contact?: Contact, organizationId?: number) {
  return {
    name: contact?.name ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: String(contact ? (contact.organization_id ?? "") : (organizationId ?? "")),
    status: contact?.status ?? "lead",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
  };
}

function Form({ contact, organizationId, organizations, onClose }: Props & { organizations: Organization[] }) {
  const form = useForm({ defaultValues: startingValues(contact, organizationId) });
  const { errors, dirtyFields } = form.formState;
  const save = useSave<Contact>();
  return (
    <FormDialog
      title={contact ? "Edit contact" : "Add contact"}
      form={form}
      saveLabel="Save contact"
      failure="Couldn't save the contact."
      onClose={onClose}
      onSave={async (values) => {
        const typed = { ...values, organization_id: idOrBlank(values.organization_id) };
        const fields = contact ? changedOnly(typed, dirtyFields) : filledIn(typed);
        await save.mutateAsync({ kind: "contacts", id: contact?.id, fields });
        toast.success("Contact saved");
      }}
    >
      <TextField wide label="Name" required error={errors.name?.message} {...form.register("name", nameRule)} />
      <TextField label="Job title" error={errors.job_title?.message} {...form.register("job_title")} />
      <SelectField label="Organization" error={errors.organization_id?.message} {...form.register("organization_id")}>
        <option value="">No organization</option>
        <RecordOptions records={organizations} />
      </SelectField>
      <TextField
        label="Email"
        type="email"
        error={errors.email?.message}
        {...form.register("email", {
          validate: (typed) =>
            /^([^@\s]+@[^@\s]+\.[^@\s]+)?$/.test(typed.trim()) ||
            "Enter a full email address, such as name@example.com.",
        })}
      />
      <TextField label="Phone" type="tel" error={errors.phone?.message} {...form.register("phone")} />
      <SelectField label="Status" error={errors.status?.message} {...form.register("status")}>
        <option value="lead">Lead</option>
        <option value="qualified">Qualified</option>
        <option value="customer">Customer</option>
      </SelectField>
    </FormDialog>
  );
}
