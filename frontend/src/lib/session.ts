// Who is signed in. Supabase's library keeps the session in this browser, refreshes its token
// and tells every open tab when someone signs in or out.
import { createClient, isAuthRetryableFetchError, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

export interface Person {
  id: string;
  /** Their name, or their email if they have no name. The backend uses the same rule. */
  name: string;
  email: string;
  initials: string;
}

/** Undefined until this browser has been asked, and null when nobody is signed in. */
let person: Person | null | undefined;
const listeners = new Set<() => void>();

/** AR for Alex Rivera, and SA for sam@example.com */
export function initialsOf(name: string): string {
  const words = name
    .split("@")[0]!
    .split(/[\s._+-]+/)
    .filter(Boolean);
  const letters = words.length > 1 ? [words[0]!, words.at(-1)!].map((word) => [...word][0]) : [...(words[0] ?? "?")];
  return letters.slice(0, 2).join("").toUpperCase();
}

export function personFrom({ id, email = "", user_metadata: details }: User): Person {
  const names: unknown[] = [details.name, details.full_name, email];
  const name = names.find((each): each is string => typeof each === "string" && each.trim() !== "")?.trim() ?? "";
  return { id, name, email, initials: initialsOf(name) };
}

function show(user: User | undefined) {
  const next = user ? personFrom(user) : null;
  // A refreshed token brings the same person again, which nothing on screen needs to hear about
  if (person && next && person.id === next.id && person.name === next.name) return;
  person = next;
  listeners.forEach((listener) => listener());
}

let client: SupabaseClient | undefined;

function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
    client.auth.onAuthStateChange((_event, session) => show(session?.user));
  }
  return client;
}

function subscribe(listener: () => void) {
  supabase();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSession = () => useSyncExternalStore(subscribe, () => person);

/** The token to send with a request, or null when nobody is signed in. Throws if it's too old and can't be renewed. */
export async function accessToken(): Promise<string | null> {
  const { data, error } = await supabase().auth.getSession();
  if (error && isAuthRetryableFetchError(error)) throw error;
  return data.session?.access_token ?? null;
}

/** A new token, for when the backend refuses the one it was sent. */
export async function renewedToken(): Promise<string | null> {
  const { data, error } = await supabase().auth.refreshSession();
  if (error && isAuthRetryableFetchError(error)) throw error;
  return data.session?.access_token ?? null;
}

/** Signs in, or returns what to tell the person. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase().auth.signInWithPassword({ email, password });
  if (!error) return null;
  if (isAuthRetryableFetchError(error)) {
    return "Couldn't reach the sign-in service. Check your internet connection, then try again.";
  }
  if (error.status === 429) return "Too many tries. Wait a few minutes, then try again.";
  if (error.code === "invalid_credentials") return "That email and password don't match. Check them, then try again.";
  return "Couldn't sign you in. Try again in a moment.";
}

/** Signs out of this browser, in every tab. Other computers stay signed in. Throws if Supabase can't be told. */
export async function signOut(): Promise<void> {
  const { error } = await supabase().auth.signOut({ scope: "local" });
  if (error) throw error;
}
