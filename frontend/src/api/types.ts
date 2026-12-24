import type { Stage } from "../lib/stages";

export type Kind = "organizations" | "contacts" | "deals";
export type Status = "lead" | "qualified" | "customer";
export type LoggedType = "note" | "call" | "email";

/** The names of who added a record and who last changed it. */
export interface Authored {
  added_by: string | null;
  changed_by: string | null;
}

export interface Organization extends Authored {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
  open_deal_value: number;
}

export interface Contact extends Authored {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
}

export interface Deal extends Authored {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value: number | null;
  probability: number;
  close_date: string | null;
  position: number;
}

export interface Activity extends Authored {
  id: number;
  type: LoggedType | "stage_change";
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  deleted_deal_name: string | null;
  description: string;
  happened_at: string;
  follow_up_date: string | null;
  done: boolean;
}

export interface Records {
  organizations: Organization;
  contacts: Contact;
  deals: Deal;
}

export interface OrganizationImpact {
  contacts: number;
  deals: number;
}
export interface DealImpact {
  activities_kept: number;
  activities_deleted: number;
}
export interface ContactImpact extends DealImpact {
  deals: number;
}
export interface Impacts {
  organizations: OrganizationImpact;
  contacts: ContactImpact;
  deals: DealImpact;
}

export interface Totals {
  count: number;
  value: number;
  expected_revenue: number;
}

export interface MonthWon {
  month: string;
  count: number;
  value: number;
}

export interface FunnelStep {
  stage: Stage;
  value: number;
  percent: number;
}

export interface FollowUp extends Activity {
  follow_up_date: string;
  due: "overdue" | "today" | "upcoming";
}

export interface DashboardFigures {
  today: string;
  open_deals: Totals;
  stages: (Totals & { stage: Stage })[];
  months: MonthWon[];
  funnel: FunnelStep[];
  follow_ups: FollowUp[];
  recent_activity: Activity[];
}
