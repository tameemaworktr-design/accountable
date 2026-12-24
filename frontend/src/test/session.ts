// Stands in for lib/session.ts in tests, with Alex signed in until a test says otherwise
import type { Person } from "../lib/session";
import { vi } from "vitest";

export const ALEX: Person = { id: "1", name: "Alex Rivera", email: "alex@example.com", initials: "AR" };

export const session = {
  person: ALEX as Person | null | undefined,
  accessToken: vi.fn<() => Promise<string | null>>(),
  renewedToken: vi.fn<() => Promise<string | null>>(),
  signIn: vi.fn<(email: string, password: string) => Promise<string | null>>(),
  signOut: vi.fn<() => Promise<void>>(),
};

export function resetSession() {
  session.person = ALEX;
  session.accessToken.mockReset().mockResolvedValue("a-token");
  session.renewedToken.mockReset().mockResolvedValue("a-new-token");
  session.signIn.mockReset().mockResolvedValue(null);
  session.signOut.mockReset().mockResolvedValue(undefined);
}
