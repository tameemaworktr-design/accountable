import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, vi } from "vitest";
import { resetSession, session } from "./session";

vi.mock("../lib/session", () => ({ ...session, useSession: () => session.person }));
beforeEach(resetSession);

afterEach(() => {
  cleanup();
  // Sonner keeps its messages, and would show them again in the next test
  toast.dismiss();
  vi.unstubAllGlobals();
});

// jsdom has no layout or pointer capture, which Radix and Sonner ask about
window.matchMedia ??= (query) =>
  ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }) as unknown as MediaQueryList;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => {};
