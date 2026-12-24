// The pages for one organization, contact or deal
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useRecord, useRecords } from "../api/queries";
import type { Authored, Contact, Deal, Kind, Organization, Records } from "../api/types";
import { ContactForm } from "../components/ContactForm";
import { DealForm } from "../components/DealForm";
import { DeleteDialog, NOUN } from "../components/DeleteDialog";
import { OrganizationForm } from "../components/OrganizationForm";
import { TimelinePanel } from "../components/Timeline";
import {
  Button,
  Count,
  Empty,
  LateLabel,
  Loaded,
  OutsideLink,
  PageTitle,
  Panel,
  StageLabel,
  StatusLabel,
  TextLink,
} from "../components/ui";
import { isLate, showDate, useToday } from "../lib/dates";
import { money } from "../lib/format";
import { expectedRevenue } from "../lib/money";
import { closeDateLabel } from "../lib/stages";
import { compare } from "../lib/tables";
import { NotFound } from "./NotFound";
import { shortAddress } from "./tables";

const LIST = { organizations: "Organizations", contacts: "Contacts", deals: "Deals" } satisfies Record<Kind, string>;

/** Loads the record in the address, and says so if it no longer exists. */
function RecordPage<K extends Kind>({ kind, children }: { kind: K; children: (record: Records[K]) => ReactNode }) {
  const { id = "" } = useParams();
  const missing = (
    <NotFound
      title={`${NOUN[kind][0]!.toUpperCase()}${NOUN[kind].slice(1)} not found`}
      message={`This ${NOUN[kind]} no longer exists.`}
      to={`/${kind}`}
      back={`Go to ${LIST[kind].toLowerCase()}`}
    />
  );
  // The key starts the page afresh when a link leads from one record to another
  return /^\d{1,15}$/.test(id) ? <LoadedRecord key={id} {...{ kind, missing, children }} id={Number(id)} /> : missing;
}

function LoadedRecord<K extends Kind>({
  kind,
  id,
  missing,
  children,
}: {
  kind: K;
  id: number;
  missing: ReactNode;
  children: (record: Records[K]) => ReactNode;
}) {
  const query = useRecord(kind, id);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const navigate = useNavigate();
  return (
    <Loaded query={query} what={`the ${NOUN[kind]}`} missing={missing}>
      {(record) => (
        <>
          <PageTitle
            title={record.name}
            before={
              <TextLink to={`/${kind}`} className="mb-1 inline-flex items-center gap-1 text-small">
                <ArrowLeft size={14} aria-hidden />
                {LIST[kind]}
              </TextLink>
            }
          >
            <div className="flex shrink-0 gap-2">
              <Button onClick={() => setEditing(true)}>
                <Pencil size={16} aria-hidden />
                Edit
              </Button>
              <Button onClick={() => setDeleting(true)}>
                <Trash2 size={16} aria-hidden />
                Delete
              </Button>
            </div>
          </PageTitle>
          <div className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-5">{children(record)}</div>
          {editing && <EditForm kind={kind} record={record} onClose={() => setEditing(false)} />}
          {deleting && (
            <DeleteDialog
              kind={kind}
              record={record}
              onDeleted={() => navigate(`/${kind}`)}
              onClose={() => setDeleting(false)}
            />
          )}
        </>
      )}
    </Loaded>
  );
}

function EditForm({ kind, record, onClose }: { kind: Kind; record: Records[Kind]; onClose: () => void }) {
  if (kind === "organizations") return <OrganizationForm organization={record as Organization} onClose={onClose} />;
  if (kind === "contacts") return <ContactForm contact={record as Contact} onClose={onClose} />;
  return <DealForm deal={record as Deal} onClose={onClose} />;
}

function Details({ of, rows }: { of: Authored; rows: [label: string, value: ReactNode][] }) {
  const all = [...rows, ["Added by", of.added_by], ["Last changed by", of.changed_by]] as const;
  return (
    <Panel title="Details">
      <dl className="space-y-3.5">
        {all.map(([label, value]) => (
          <div key={label}>
            <dt className="text-small text-quiet">{label}</dt>
            <dd className="break-words whitespace-pre-line">{value || <span className="text-quiet">Not set</span>}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

const Figure = ({ children }: { children: ReactNode }) => <span className="figure">{children}</span>;

function Linked({
  title,
  count,
  onAdd,
  add,
  empty,
  children,
}: {
  title: string;
  count: number;
  onAdd: () => void;
  add: string;
  empty: string;
  children: ReactNode;
}) {
  return (
    <Panel
      title={
        <>
          {title}
          <Count>{count}</Count>
        </>
      }
      tools={
        <Button look="quiet" className="-my-2 -mr-3 px-3!" onClick={onAdd}>
          <Plus size={16} aria-hidden />
          {add}
        </Button>
      }
    >
      {count === 0 ? <Empty>{empty}</Empty> : <ul className="-mx-2.5">{children}</ul>}
    </Panel>
  );
}

const linkedRow = "grid items-center gap-3 rounded-[10px] px-2.5 py-2 hover:bg-hover";

function DealsPanel({
  belongs,
  start,
}: {
  belongs: (deal: Deal) => boolean;
  start: { organization_id?: number | null; contact_id?: number };
}) {
  const deals = useRecords("deals");
  const today = useToday();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Loaded query={deals} what="the deals">
        {(all) => {
          const theirs = all.filter(belongs).sort((a, b) => compare(a.name, b.name));
          return (
            <Linked
              title="Deals"
              count={theirs.length}
              add="Add deal"
              onAdd={() => setAdding(true)}
              empty="No deals yet."
            >
              {theirs.map((deal) => (
                <li key={deal.id} className={`${linkedRow} grid-cols-[minmax(0,1fr)_110px_100px_170px]`}>
                  <TextLink to={`/deals/${deal.id}`} className="font-semibold break-words">
                    {deal.name}
                  </TextLink>
                  <span>
                    <StageLabel stage={deal.stage} />
                  </span>
                  <span className="figure text-right text-[14px]">{deal.value !== null && money(deal.value)}</span>
                  <span className="figure flex items-center justify-end gap-2 text-right text-[14px]">
                    {isLate(deal, today) && <LateLabel />}
                    <span className="sr-only">{closeDateLabel(deal.stage)}</span>
                    {deal.close_date && showDate(deal.close_date)}
                  </span>
                </li>
              ))}
            </Linked>
          );
        }}
      </Loaded>
      {adding && <DealForm start={start} onClose={() => setAdding(false)} />}
    </>
  );
}

function ContactsPanel({ organizationId }: { organizationId: number }) {
  const contacts = useRecords("contacts");
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Loaded query={contacts} what="the contacts">
        {(all) => {
          const theirs = all
            .filter((contact) => contact.organization_id === organizationId)
            .sort((a, b) => compare(a.name, b.name));
          return (
            <Linked
              title="Contacts"
              count={theirs.length}
              add="Add contact"
              onAdd={() => setAdding(true)}
              empty="No contacts yet."
            >
              {theirs.map((contact) => (
                <li key={contact.id} className={`${linkedRow} grid-cols-[minmax(0,1fr)_minmax(0,1fr)_100px]`}>
                  <TextLink to={`/contacts/${contact.id}`} className="font-semibold break-words">
                    {contact.name}
                  </TextLink>
                  <span className="break-words">{contact.job_title}</span>
                  <span className="text-right">
                    <StatusLabel status={contact.status} />
                  </span>
                </li>
              ))}
            </Linked>
          );
        }}
      </Loaded>
      {adding && <ContactForm organizationId={organizationId} onClose={() => setAdding(false)} />}
    </>
  );
}

export const OrganizationPage = () => (
  <RecordPage kind="organizations">
    {(organization) => (
      <>
        <Details
          of={organization}
          rows={[
            ["Industry", organization.industry],
            [
              "Website",
              organization.website && (
                <OutsideLink href={organization.website}>{shortAddress(organization.website)}</OutsideLink>
              ),
            ],
            ["Open deals, US dollars", <Figure key="value">{money(organization.open_deal_value)}</Figure>],
            ["Notes", organization.notes],
          ]}
        />
        <div className="grid min-w-0 gap-5">
          <ContactsPanel organizationId={organization.id} />
          <DealsPanel
            belongs={(deal) => deal.organization_id === organization.id}
            start={{ organization_id: organization.id }}
          />
        </div>
      </>
    )}
  </RecordPage>
);

export const ContactPage = () => (
  <RecordPage kind="contacts">
    {(contact) => (
      <>
        <Details
          of={contact}
          rows={[
            ["Status", <StatusLabel key="status" status={contact.status} />],
            ["Job title", contact.job_title],
            [
              "Organization",
              contact.organization_id && (
                <TextLink to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</TextLink>
              ),
            ],
            ["Email", contact.email && <OutsideLink href={`mailto:${contact.email}`}>{contact.email}</OutsideLink>],
            ["Phone", contact.phone && <Figure>{contact.phone}</Figure>],
          ]}
        />
        <div className="grid min-w-0 gap-5">
          <DealsPanel
            belongs={(deal) => deal.contact_id === contact.id}
            start={{ contact_id: contact.id, organization_id: contact.organization_id }}
          />
          <TimelinePanel of={{ contact_id: contact.id }} />
        </div>
      </>
    )}
  </RecordPage>
);

export function DealPage() {
  const today = useToday();
  return (
    <RecordPage kind="deals">
      {(deal) => (
        <>
          <Details
            of={deal}
            rows={[
              ["Stage", <StageLabel key="stage" stage={deal.stage} />],
              ["Value, US dollars", deal.value !== null && <Figure>{money(deal.value)}</Figure>],
              ["Probability of close", <Figure key="probability">{deal.probability}%</Figure>],
              [
                "Expected revenue, US dollars",
                <Figure key="expected">{money(expectedRevenue(deal.value, deal.probability))}</Figure>,
              ],
              [
                closeDateLabel(deal.stage),
                deal.close_date && (
                  <span className="flex items-center gap-2">
                    <Figure>{showDate(deal.close_date)}</Figure>
                    {isLate(deal, today) && <LateLabel />}
                  </span>
                ),
              ],
              [
                "Organization",
                deal.organization_id && (
                  <TextLink to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</TextLink>
                ),
              ],
              [
                "Main contact",
                deal.contact_id && <TextLink to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</TextLink>,
              ],
            ]}
          />
          <TimelinePanel of={{ deal_id: deal.id }} />
        </>
      )}
    </RecordPage>
  );
}
