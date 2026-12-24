import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { Toaster } from "sonner";
import { vi } from "vitest";
import { createQueryClient } from "../api/queries";
import type { Activity, Contact, Deal, Organization } from "../api/types";

export interface Sent {
  method: string;
  path: string;
  body: unknown;
}

const authored = { added_by: "Alex Rivera", changed_by: "Alex Rivera" };

type Answer = { status?: number; body?: unknown };

/** Shows a component with a pretend backend. `answers` maps "GET contacts" to what it returns. */
export function show(ui: ReactNode, answers: Record<string, Answer> = {}) {
  const sent: Sent[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (address: string, options: RequestInit) => {
      const path = address.replace("/api/", "");
      const method = options.method!;
      if (method !== "GET") sent.push({ method, path, body: options.body && JSON.parse(String(options.body)) });
      const answer = answers[`${method} ${path}`];
      if (!answer) throw new Error(`Unexpected request: ${method} ${path}`);
      return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 });
    }),
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>{ui}</MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  );
  return { sent, user: userEvent.setup() };
}

export const organization = (id: number, name: string): Organization => ({
  ...authored,
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  deal_count: 0,
  open_deal_value: 0,
});

export const contact = (id: number, name: string, extra: Partial<Contact> = {}): Contact => ({
  ...authored,
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  ...extra,
});

export const deal = (extra: Partial<Deal> = {}): Deal => ({
  ...authored,
  id: 7,
  name: "Rollout",
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "Proposal",
  value: 48000,
  probability: 65,
  close_date: "2030-02-01",
  position: 0,
  ...extra,
});

export const activity = (id: number, extra: Partial<Activity> = {}): Activity => ({
  ...authored,
  id,
  type: "note",
  contact_id: 1,
  contact_name: "Priya Raman",
  deal_id: null,
  deal_name: null,
  deleted_deal_name: null,
  description: `Entry ${id}`,
  happened_at: "2026-12-01T09:00:00Z",
  follow_up_date: null,
  done: false,
  ...extra,
});
