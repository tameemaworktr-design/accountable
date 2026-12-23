import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useSave } from "../api/queries";
import type { Organization } from "../api/types";
import { changedOnly, filledIn, FormDialog, TextArea, TextField } from "./FormDialog";

export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const form = useForm({
    defaultValues: {
      name: organization?.name ?? "",
      industry: organization?.industry ?? "",
      website: organization?.website ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const { errors, dirtyFields } = form.formState;
  const save = useSave<Organization>();
  return (
    <FormDialog
      title={organization ? "Edit organization" : "Add organization"}
      form={form}
      saveLabel="Save organization"
      failure="Couldn't save the organization."
      onClose={onClose}
      onSave={async (values) => {
        const fields = organization ? changedOnly(values, dirtyFields) : filledIn(values);
        await save.mutateAsync({ kind: "organizations", id: organization?.id, fields });
        toast.success("Organization saved");
      }}
    >
      <TextField wide label="Name" required error={errors.name?.message} {...form.register("name", nameRule)} />
      <TextField label="Industry" error={errors.industry?.message} {...form.register("industry")} />
      <TextField
        label="Website"
        placeholder="www.example.com"
        error={errors.website?.message}
        {...form.register("website", {
          validate: (typed) => isWebsite(typed.trim()) || "Enter a web address, such as www.example.com.",
        })}
      />
      <TextArea wide label="Notes" error={errors.notes?.message} {...form.register("notes")} />
    </FormDialog>
  );
}

/** Blank, or a web page's address with or without https://. The backend checks again before saving. */
function isWebsite(typed: string): boolean {
  if (typed === "") return true;
  const address = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(typed) ? typed : `https://${typed}`;
  return /^https?:\/\/[^\s\\<>"]+$/i.test(address) && URL.canParse(address) && new URL(address).hostname.includes(".");
}

export const nameRule = { validate: (name: string) => name.trim() !== "" || "Enter a name." };
