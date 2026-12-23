// The three tables: organizations, contacts and deals
import { useMemo, useState } from "react";
import { useRecords } from "../api/queries";
import type { Contact, Deal, Organization } from "../api/types";
import { ContactFilter, type StatusFilter } from "../components/ContactFilter";
import { ContactForm } from "../components/ContactForm";
import { DealForm } from "../components/DealForm";
import { OrganizationForm } from "../components/OrganizationForm";
import { RecordTable } from "../components/RecordTable";
import { LateLabel, Loaded, OutsideLink, StageLabel, StatusLabel, TextLink } from "../components/ui";
import { isLate, showDate, useToday } from "../lib/dates";
import { money } from "../lib/format";
import { stageOrder, type TableColumn } from "../lib/tables";

/** Which form is open: one for a new record, one for a record being edited, or none. */
type Editing<T> = "new" | T | null;

export const shortAddress = (website: string) => website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

const organizationColumns: TableColumn<Organization>[] = [
  { id: "industry", header: "Industry", value: (o) => o.industry, width: "17%" },
  {
    id: "website",
    header: "Website",
    value: (o) => o.website && shortAddress(o.website),
    cell: (o) => o.website && <OutsideLink href={o.website}>{shortAddress(o.website)}</OutsideLink>,
    width: "24%",
  },
  { id: "contacts", header: "Contacts", value: (o) => o.contact_count, numeric: true, width: "10%" },
  { id: "deals", header: "Deals", value: (o) => o.deal_count, numeric: true, width: "9%" },
  {
    id: "open_value",
    header: "Open deals, US$",
    value: (o) => o.open_deal_value,
    cell: (o) => money(o.open_deal_value),
    numeric: true,
    width: "15%",
  },
];

export function Organizations() {
  const organizations = useRecords("organizations");
  const [editing, setEditing] = useState<Editing<Organization>>(null);
  return (
    <>
      <Loaded query={organizations} what="the organizations">
        {(records) => (
          <RecordTable
            kind="organizations"
            title="Organizations"
            records={records}
            columns={organizationColumns}
            onAdd={() => setEditing("new")}
            onEdit={setEditing}
          />
        )}
      </Loaded>
      {editing && (
        <OrganizationForm organization={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

const organizationLink = ({ organization_id, organization_name }: Contact | Deal) =>
  organization_id && <TextLink to={`/organizations/${organization_id}`}>{organization_name}</TextLink>;

const contactColumns: TableColumn<Contact>[] = [
  { id: "job_title", header: "Job title", value: (c) => c.job_title, width: "15%" },
  {
    id: "organization",
    header: "Organization",
    value: (c) => c.organization_name,
    cell: organizationLink,
    width: "16%",
  },
  // Sorted in the order a contact moves through them
  {
    id: "status",
    header: "Status",
    value: (c) => ["lead", "qualified", "customer"].indexOf(c.status),
    cell: (c) => <StatusLabel status={c.status} />,
    width: "10.5%",
  },
  {
    id: "email",
    header: "Email",
    value: (c) => c.email,
    cell: (c) =>
      c.email && (
        <OutsideLink className="text-[14px]" href={`mailto:${c.email}`}>
          {c.email}
        </OutsideLink>
      ),
    width: "23%",
  },
  { id: "phone", header: "Phone", value: (c) => c.phone, numeric: true, width: "14.5%" },
];

export function Contacts() {
  const contacts = useRecords("contacts");
  const [editing, setEditing] = useState<Editing<Contact>>(null);
  return (
    <>
      <Loaded query={contacts} what="the contacts">
        {(records) => <ContactsTable contacts={records} onAdd={() => setEditing("new")} onEdit={setEditing} />}
      </Loaded>
      {editing && <ContactForm contact={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

export function ContactsTable({
  contacts,
  onAdd,
  onEdit,
}: {
  contacts: Contact[];
  onAdd: () => void;
  onEdit: (contact: Contact) => void;
}) {
  const [status, setStatus] = useState<StatusFilter>("all");
  return (
    <RecordTable
      kind="contacts"
      title="Contacts"
      records={status === "all" ? contacts : contacts.filter((contact) => contact.status === status)}
      columns={contactColumns}
      filter={<ContactFilter contacts={contacts} chosen={status} onChoose={setStatus} />}
      onAdd={onAdd}
      onEdit={onEdit}
    />
  );
}

export function Deals() {
  const deals = useRecords("deals");
  const today = useToday();
  const columns = useMemo(() => dealColumns(today), [today]);
  const [editing, setEditing] = useState<Editing<Deal>>(null);
  return (
    <>
      <Loaded query={deals} what="the deals">
        {(records) => (
          <RecordTable
            kind="deals"
            title="Deals"
            records={records}
            columns={columns}
            onAdd={() => setEditing("new")}
            onEdit={setEditing}
          />
        )}
      </Loaded>
      {editing && <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

const dealColumns = (today: string): TableColumn<Deal>[] => [
  {
    id: "organization",
    header: "Organization",
    value: (d) => d.organization_name,
    cell: organizationLink,
    width: "16%",
  },
  {
    id: "contact",
    header: "Main contact",
    value: (d) => d.contact_name,
    cell: (d) => d.contact_id && <TextLink to={`/contacts/${d.contact_id}`}>{d.contact_name}</TextLink>,
    width: "13%",
  },
  { id: "stage", header: "Stage", value: stageOrder, cell: (d) => <StageLabel stage={d.stage} />, width: "11.5%" },
  {
    id: "value",
    header: "Value, US$",
    value: (d) => d.value,
    cell: (d) => d.value !== null && money(d.value),
    numeric: true,
    width: "11.5%",
  },
  {
    id: "probability",
    header: "Probability",
    value: (d) => d.probability,
    cell: (d) => `${d.probability}%`,
    numeric: true,
    width: "10%",
  },
  {
    id: "close_date",
    header: "Close date",
    value: (d) => d.close_date,
    cell: (d) =>
      d.close_date && (
        <span className="inline-flex flex-wrap items-center justify-end gap-x-2">
          {isLate(d, today) && <LateLabel />}
          <span className="whitespace-nowrap">{showDate(d.close_date)}</span>
        </span>
      ),
    numeric: true,
    width: "13%",
  },
];
