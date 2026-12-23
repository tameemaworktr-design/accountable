import { type ComponentProps, type ReactNode, useId, useState } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { ApiError, explain } from "../api/client";
import { Confirm, Modal } from "./dialogs";
import { Button } from "./ui";

/** A form in a dialog. Problems appear beside their field, and closing a changed form asks first. */
export function FormDialog<T extends FieldValues>({
  title,
  form,
  saveLabel,
  cancelLabel = "Cancel",
  failure,
  onSave,
  onClose,
  children,
}: {
  title: string;
  form: UseFormReturn<T>;
  saveLabel: string;
  cancelLabel?: string;
  /** Shown if saving fails, such as "Couldn't save the deal." */
  failure: string;
  /** Saves the form, and throws if that fails. */
  onSave: (values: T) => Promise<unknown>;
  onClose: () => void;
  children: ReactNode;
}) {
  const [discarding, setDiscarding] = useState(false);
  // Read here so the form keeps track of them
  const { isDirty, isSubmitting } = form.formState;

  const save = form.handleSubmit(async (values) => {
    try {
      await onSave(values);
    } catch (error) {
      const problems = error instanceof ApiError ? Object.entries(error.fields) : [];
      const beside = problems.filter(([field]) => field in values);
      beside.forEach(([field, message], i) => form.setError(field as Path<T>, { message }, { shouldFocus: i === 0 }));
      if (beside.length === 0) toast.error(explain(failure, error));
      return;
    }
    onClose();
  });

  return (
    <Modal title={title} onClose={() => (isDirty ? setDiscarding(true) : onClose())}>
      <form onSubmit={save} noValidate>
        <div className="grid grid-cols-2 gap-x-5 gap-y-4">{children}</div>
        <div className="mt-7 flex justify-end gap-3">
          <Button look="quiet" onClick={() => (isDirty ? setDiscarding(true) : onClose())}>
            {cancelLabel}
          </Button>
          <Button look="main" type="submit" disabled={isSubmitting}>
            {saveLabel}
          </Button>
        </div>
      </form>
      {discarding && (
        <Confirm
          title="Close without saving?"
          action="Discard changes"
          cancel="Keep editing"
          onConfirm={onClose}
          onClose={() => setDiscarding(false)}
        >
          The changes in this form will be lost.
        </Confirm>
      )}
    </Modal>
  );
}

const control =
  "w-full rounded-[10px] border border-outline bg-white px-3 py-2 aria-invalid:border-raspberry-deep disabled:bg-page disabled:text-quiet";

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  wide?: boolean;
}

function Field({
  label,
  required,
  error,
  hint,
  wide,
  children,
}: FieldProps & {
  children: (props: {
    id: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
    "aria-required"?: true;
  }) => ReactNode;
}) {
  const id = useId();
  const described = error || hint ? `${id}-note` : undefined;
  return (
    <div className={wide ? "col-span-2" : "min-w-0"}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
        {required && <span className="text-small font-normal text-quiet"> (required)</span>}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": described,
        "aria-required": required || undefined,
      })}
      {(error || hint) && (
        <p id={described} className={`mt-1 text-small ${error ? "font-medium text-raspberry-deep" : "text-quiet"}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export const TextField = ({
  label,
  required,
  error,
  hint,
  wide,
  className = "",
  ...rest
}: FieldProps & ComponentProps<"input">) => (
  <Field {...{ label, required, error, hint, wide }}>
    {(props) => <input type="text" autoComplete="off" className={`${control} ${className}`} {...rest} {...props} />}
  </Field>
);

export const TextArea = ({ label, required, error, hint, wide, ...rest }: FieldProps & ComponentProps<"textarea">) => (
  <Field {...{ label, required, error, hint, wide }}>
    {(props) => <textarea rows={4} className={`${control} block`} {...rest} {...props} />}
  </Field>
);

export const SelectField = ({ label, required, error, hint, wide, ...rest }: FieldProps & ComponentProps<"select">) => (
  <Field {...{ label, required, error, hint, wide }}>
    {(props) => <select className={`${control} h-[41px]`} {...rest} {...props} />}
  </Field>
);

/** The fields to send for a new record: everything filled in. */
export function filledIn(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "" && value !== null));
}

/** The fields to send for an edit: only the ones that changed, with a cleared one sent as null. */
export function changedOnly(
  values: Record<string, unknown>,
  changed: Partial<Record<string, unknown>>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([field]) => changed[field])
      .map(([field, value]) => [field, value === "" ? null : value]),
  );
}
