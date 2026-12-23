// Helpers for forms that link to other records
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { compare } from "../lib/tables";
import { Modal } from "./dialogs";
import { Button } from "./ui";

/** Waits for the records a form offers as choices, so its boxes never start out empty. */
export function FormLoader({
  queries,
  onClose,
  children,
}: {
  queries: UseQueryResult<unknown>[];
  onClose: () => void;
  children: () => ReactNode;
}) {
  if (queries.every((query) => query.data !== undefined)) return children();
  if (!queries.some((query) => query.isError)) return null;
  return (
    <Modal title="Couldn't open the form" onClose={onClose}>
      <div role="alert" className="space-y-4">
        <p>Check that Accountable is still running, then try again.</p>
        <Button onClick={() => queries.forEach((query) => query.isError && query.refetch())}>Try again</Button>
      </div>
    </Modal>
  );
}

export const RecordOptions = ({
  records,
}: {
  records: { id: number; name: string; organization_name?: string | null }[];
}) =>
  [...records]
    .sort((a, b) => compare(a.name, b.name))
    .map(({ id, name, organization_name }) => (
      <option key={id} value={id}>
        {organization_name ? `${name} (${organization_name})` : name}
      </option>
    ));

export const idOrBlank = (choice: string) => (choice === "" ? "" : Number(choice));
