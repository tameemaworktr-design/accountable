import { AuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

vi.unmock("./session");

type Listener = (event: string, session: { user: User } | null) => void;

const auth = vi.hoisted(() => ({
  listener: undefined as Listener | undefined,
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@supabase/supabase-js", async (original) => ({
  ...(await original<object>()),
  createClient: () => ({
    auth: { ...auth, onAuthStateChange: (listener: Listener) => (auth.listener = listener) },
  }),
}));

const { accessToken, initialsOf, personFrom, renewedToken, signIn, signOut, useSession } = await import("./session");

const user = (details: object, email = "sam@example.com") => ({ id: "1", email, user_metadata: details }) as User;
const offline = new AuthRetryableFetchError("Failed to fetch", 0);

beforeEach(() => {
  for (const mock of [auth.getSession, auth.refreshSession, auth.signInWithPassword, auth.signOut]) mock.mockReset();
});

test.each([
  ["Alex Rivera", "AR"],
  ["Mary Ann van der Berg", "MB"],
  ["Élodie Ñúñez", "ÉÑ"],
  ["Cher", "CH"],
  ["x", "X"],
  ["sam@example.com", "SA"],
  ["jane.smith@example.com", "JS"],
])("the initials of %s are %s", (name, initials) => {
  expect(initialsOf(name)).toBe(initials);
});

test.each([
  [{ name: " Alex Rivera ", full_name: "Other" }, "Alex Rivera"],
  [{ full_name: "Alex R" }, "Alex R"],
  [{ name: "  " }, "sam@example.com"],
  [{ name: 7 }, "sam@example.com"],
  [{}, "sam@example.com"],
])("someone with the details %j goes by %s", (details, name) => {
  expect(personFrom(user(details))).toMatchObject({ name, email: "sam@example.com" });
});

test("the screen hears when someone signs in or out", () => {
  const { result } = renderHook(useSession);
  expect(result.current).toBeUndefined();
  act(() => auth.listener!("INITIAL_SESSION", null));
  expect(result.current).toBeNull();
  act(() => auth.listener!("SIGNED_IN", { user: user({ name: "Alex Rivera" }) }));
  expect(result.current).toMatchObject({ name: "Alex Rivera", initials: "AR" });
  const before = result.current;
  act(() => auth.listener!("TOKEN_REFRESHED", { user: user({ name: "Alex Rivera" }) }));
  expect(result.current).toBe(before);
  act(() => auth.listener!("SIGNED_OUT", null));
  expect(result.current).toBeNull();
});

test.each([
  ["the current token", accessToken, auth.getSession],
  ["a new token", renewedToken, auth.refreshSession],
])("%s is given, or nothing when signed out, and a lost connection isn't signing out", async (_, ask, supabase) => {
  supabase.mockResolvedValue({ data: { session: { access_token: "abc" } }, error: null });
  expect(await ask()).toBe("abc");
  supabase.mockResolvedValue({ data: { session: null }, error: null });
  expect(await ask()).toBeNull();
  supabase.mockResolvedValue({ data: { session: null }, error: offline });
  await expect(ask()).rejects.toBe(offline);
});

test.each([
  [null, null],
  [{ code: "invalid_credentials", status: 400 }, /email and password don't match/],
  [offline, /internet connection/],
  [{ status: 429 }, /Too many tries/],
  [{ status: 500 }, /Couldn't sign you in/],
])("signing in with the problem %j explains it", async (error, expected) => {
  auth.signInWithPassword.mockResolvedValue({ error });
  const problem = await signIn("sam@example.com", "secret");
  if (expected) expect(problem).toMatch(expected);
  else expect(problem).toBeNull();
});

test("signing out leaves other computers signed in", async () => {
  auth.signOut.mockResolvedValue({ error: null });
  await signOut();
  expect(auth.signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
  auth.signOut.mockResolvedValue({ error: offline });
  await expect(signOut()).rejects.toBe(offline);
});
