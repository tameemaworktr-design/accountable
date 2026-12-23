import {
  type ColumnDef,
  createSortedRowModel,
  type RowData,
  rowSortingFeature,
  tableFeatures,
} from "@tanstack/react-table";
import type { ReactNode } from "react";
import type { Contact, Deal, Organization } from "../api/types";
import { STAGES } from "./stages";

/** The parts of each record its search box looks in. */
export const SEARCHED = {
  organizations: (o: Organization) => [o.name, o.industry, o.website],
  contacts: (c: Contact) => [c.name, c.job_title, c.organization_name, c.email, c.phone],
  deals: (d: Deal) => [d.name, d.organization_name, d.contact_name],
};

export function matches(parts: (string | null)[], search: string): boolean {
  const wanted = search.trim().toLowerCase();
  return wanted === "" || parts.some((part) => part?.toLowerCase().includes(wanted));
}

/** Pipeline order, for sorting by stage. */
export const stageOrder = (deal: Pick<Deal, "stage">) => STAGES.indexOf(deal.stage);

const inOrder = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Numbers as numbers, dates as dates, and text ignoring case. The table puts blanks last. */
export function compare(a: string | number, b: string | number): number {
  return typeof a === "number" && typeof b === "number" ? a - b : inOrder.compare(String(a), String(b));
}

/** One column of a record table. A null value is blank and always sorts last. */
export interface TableColumn<T> {
  id: string;
  header: string;
  value: (record: T) => string | number | null;
  cell?: (record: T) => ReactNode;
  /** Money, dates and counts: right-aligned in the number font. */
  numeric?: boolean;
  width?: string;
}

export const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() });

export function toColumnDefs<T extends RowData>(columns: TableColumn<T>[]): ColumnDef<typeof features, T, unknown>[] {
  return columns.map((column) => ({
    id: column.id,
    header: column.header,
    accessorFn: (record: T) => column.value(record) ?? undefined,
    sortFn: (a, b, id) => compare(a.getValue<string | number>(id), b.getValue<string | number>(id)),
    sortUndefined: "last" as const,
    sortDescFirst: false,
  }));
}
