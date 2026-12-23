import { expect, type Page, test as base } from "@playwright/test";
import { App } from "./servers";

type TestFixtures = {
  /** Call with a pattern when a test causes a browser error on purpose, such as a stopped backend. */
  allowConsole: (pattern: RegExp) => void;
  watched: void;
};

export const test = base.extend<TestFixtures, { app: App }>({
  app: [
    async ({}, use, worker) => {
      const app = new App(worker.parallelIndex);
      try {
        await app.start();
        await use(app);
      } finally {
        await app.stop();
      }
    },
    { scope: "worker", timeout: 60_000 },
  ],

  baseURL: async ({ app }, use) => use(app.url),

  allowConsole: async ({}, use) => {
    allowed.length = 0;
    await use((pattern) => allowed.push(pattern));
  },

  // Every test starts from the sample data, and fails on a console error or warning,
  // or on a request to another computer
  watched: [
    async ({ app, page, allowConsole: _ }, use) => {
      app.reset();
      const problems: string[] = [];
      page.on("console", (message) => {
        const text = message.text();
        if (["error", "warning"].includes(message.type()) && !allowed.some((pattern) => pattern.test(text))) {
          problems.push(`${message.type()}: ${text}`);
        }
      });
      page.on("pageerror", (error) => problems.push(`uncaught: ${error.message}`));
      page.on("request", (request) => {
        const { protocol, hostname } = new URL(request.url());
        if (/^(http|ws)/.test(protocol) && hostname !== "127.0.0.1") problems.push(`outside request: ${request.url()}`);
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

const allowed: RegExp[] = [];

export { expect };

/** Reads records straight from the API, to compare with what the screen shows. */
export async function read<T = any>(app: App, path: string): Promise<T> {
  const answer = await fetch(`${app.api}/${path}`);
  if (!answer.ok) throw new Error(`${path} answered ${answer.status}`);
  return answer.json() as Promise<T>;
}

export async function send<T = any>(app: App, method: string, path: string, body: object): Promise<T> {
  const answer = await fetch(`${app.api}/${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!answer.ok) throw new Error(`${path} answered ${answer.status}: ${await answer.text()}`);
  return answer.json() as Promise<T>;
}

export const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });

/** Today on this computer, moved by some days, as 2026-12-22. */
export function day(offset = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

export function shownDate(iso: string): string {
  const [year, month, date] = iso.split("-").map(Number) as [number, number, number];
  const names = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  return `${date} ${names[month - 1]} ${year}`;
}
