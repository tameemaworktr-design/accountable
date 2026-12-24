import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, request } from "./client";
import type { Activity, DashboardFigures, Impacts, Kind, Records } from "./types";

const worthRetrying = (failures: number, error: Error) =>
  failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500);

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Requests go ahead even if the browser thinks it's offline, so a failure is explained, not left waiting
      queries: { networkMode: "always", retry: worthRetrying, retryDelay: 300 },
      mutations: { networkMode: "always" },
    },
  });
}

/** An activity belongs to one contact's timeline or one deal's. */
export type TimelineOf = { contact_id: number } | { deal_id: number };

export const useRecords = <K extends Kind>(kind: K, enabled = true) =>
  useQuery({ queryKey: [kind], queryFn: () => request<Records[K][]>("GET", kind), enabled });

export const useRecord = <K extends Kind>(kind: K, id: number) =>
  useQuery({ queryKey: [kind, id], queryFn: () => request<Records[K]>("GET", `${kind}/${id}`) });

export const useDeleteImpact = <K extends Kind>(kind: K, id: number) =>
  useQuery({
    queryKey: [kind, id, "delete-impact"],
    queryFn: () => request<Impacts[K]>("GET", `${kind}/${id}/delete-impact`),
    // Always counted again, so the question never shows old numbers
    gcTime: 0,
  });

export const useTimeline = (of: TimelineOf) =>
  useQuery({
    queryKey: ["activities", of],
    queryFn: () =>
      request<Activity[]>(
        "GET",
        `activities?${new URLSearchParams(Object.entries(of).map(([k, v]) => [k, String(v)]))}`,
      ),
  });

export const useDashboard = () =>
  useQuery({ queryKey: ["dashboard"], queryFn: () => request<DashboardFigures>("GET", "dashboard") });

/**
 * Records are closely linked: winning a deal changes a contact, two timelines, an organization's
 * totals and the dashboard. So any saved change marks everything out of date. What's on screen
 * reloads now, and the rest reloads when it's next shown.
 */
export function useRefreshEverything() {
  const client = useQueryClient();
  return () => client.invalidateQueries();
}

interface Save {
  kind: Kind | "activities";
  /** Left out when adding a new record. */
  id?: number;
  fields: object;
}

export function useSave<T>() {
  const refresh = useRefreshEverything();
  return useMutation({
    mutationFn: ({ kind, id, fields }: Save) =>
      id === undefined ? request<T>("POST", kind, fields) : request<T>("PATCH", `${kind}/${id}`, fields),
    onSuccess: refresh,
  });
}

export function useDelete() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, id }: { kind: Kind | "activities"; id: number }) => request<void>("DELETE", `${kind}/${id}`),
    // The deleted record's own page is about to close, so it and its timeline aren't asked for again
    onSuccess: (_, { kind, id }) => {
      const link = { contacts: "contact_id", deals: "deal_id", organizations: "", activities: "" }[kind];
      const isGone = ([name, of]: readonly unknown[]) =>
        (name === kind && of === id) || (name === "activities" && (of as Record<string, number>)[link] === id);
      return client.invalidateQueries({ predicate: ({ queryKey }) => !isGone(queryKey) });
    },
  });
}
