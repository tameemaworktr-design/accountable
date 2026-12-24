import type { Contact, Deal, Kind, Organization } from "../api/types";
import { compare, matches } from "./tables";

const SHOWN_IN_EACH_GROUP = 6;

export interface Result {
  address: string;
  name: string;
  /** Tells apart two records with the same name. */
  organization: string | null;
}

export interface ResultGroup {
  kind: Kind;
  title: string;
  results: Result[];
  /** How many more matched than are shown. */
  more: number;
}

export interface Searchable {
  organizations: Organization[];
  contacts: Contact[];
  deals: Deal[];
}

const TITLES = { organizations: "Organizations", contacts: "Contacts", deals: "Deals" } satisfies Record<Kind, string>;

interface Named {
  id: number;
  name: string;
  organization_name?: string | null;
}

/** Names that start with the text come first, then the rest, each in order of name. */
function groupOf(kind: Kind, records: Named[], search: string): ResultGroup {
  const wanted = search.trim().toLowerCase();
  const isLater = ({ name }: Named) => Number(!name.toLowerCase().startsWith(wanted));
  const found = records
    .filter(({ name }) => matches([name], search))
    .sort((a, b) => isLater(a) - isLater(b) || compare(a.name, b.name) || a.id - b.id);
  return {
    kind,
    title: TITLES[kind],
    results: found.slice(0, SHOWN_IN_EACH_GROUP).map(({ id, name, organization_name: organization = null }) => ({
      address: `/${kind}/${id}`,
      name,
      organization,
    })),
    more: Math.max(0, found.length - SHOWN_IN_EACH_GROUP),
  };
}

/** The records with the text anywhere in their name, leaving out kinds with none. */
export function findRecords(records: Searchable, search: string): ResultGroup[] {
  if (search.trim() === "") return [];
  return (Object.keys(TITLES) as Kind[])
    .map((kind) => groupOf(kind, records[kind], search))
    .filter(({ results }) => results.length > 0);
}
