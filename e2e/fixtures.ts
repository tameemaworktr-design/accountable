import { type BrowserContext, expect, type Page, test as base } from "@playwright/test";
import type { Deal } from "../frontend/src/api/types";
import { ALEX, App, PASSWORD, type Ports } from "./servers";

type TestFixtures = {
  /** Call with a pattern when a test causes a browser error on purpose, such as a stopped backend. */
  allowConsole: (pattern: RegExp) => void;
  watched: void;
};

type WorkerFixtures = {
  /** The first worker's ports. Each later worker uses the next ones up. */
  firstPorts: Ports;
  app: App;
  /** What the browser keeps once Alex has signed in. */
  signedIn: Awaited<ReturnType<BrowserContext["storageState"]>>;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
  firstPorts: [
    { backend: 8100, frontend: 5273, signIn: 8200 },
    { option: true, scope: "worker" },
  ],

  app: [
    async ({ firstPorts }, use, worker) => {
      const app = new App(worker.parallelIndex, firstPorts);
      try {
        await app.start();
        await use(app);
      } finally {
        await app.stop();
      }
    },
    { scope: "worker", timeout: 60_000 },
  ],

  signedIn: [
    async ({ app, browser }, use) => {
      const page = await browser.newPage({ baseURL: app.url });
      await page.goto("/");
      await signIn(page);
      await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
      const state = await page.context().storageState();
      await page.close();
      await use(state);
    },
    { scope: "worker", timeout: 60_000 },
  ],

  // Every test starts signed in as Alex, unless it asks for SIGNED_OUT
  storageState: async ({ signedIn }, use) => use(signedIn),

  baseURL: async ({ app }, use) => use(app.url),

  // Every test fails on a console error or warning it didn't allow
  allowConsole: [
    async ({ page }, use) => {
      const allowed: RegExp[] = [];
      const problems: string[] = [];
      page.on("console", (message) => {
        const text = message.text();
        if (["error", "warning"].includes(message.type()) && !allowed.some((pattern) => pattern.test(text))) {
          problems.push(`${message.type()}: ${text}`);
        }
      });
      await use((pattern) => allowed.push(pattern));
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],

  // Every test starts from the sample data, and fails on an uncaught error,
  // or on a request to another computer
  watched: [
    async ({ app, page }, use) => {
      app.reset();
      const problems: string[] = [];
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

export { expect };

export const SIGNED_OUT = { cookies: [], origins: [] };

export async function signIn(page: Page, email = ALEX, password = PASSWORD) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Opens the menu under the initials. */
export async function openMenu(page: Page) {
  await page.getByRole("button", { name: /, your menu$/ }).click();
  return page.getByRole("menu");
}

export async function chooseTheme(page: Page, name: "Light" | "Dark" | "System") {
  await (await openMenu(page)).getByRole("menuitemradio", { name }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** Calls the API directly, as Alex or whoever is named. */
async function call(app: App, method: string, path: string, body?: object, email?: string): Promise<Response> {
  const answer = await fetch(`${app.api}/${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await app.token(email)}`, ...ZONE },
    body: body && JSON.stringify(body),
  });
  if (!answer.ok) throw new Error(`${path} answered ${answer.status}: ${await answer.text()}`);
  return answer;
}
const ZONE = { "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone };

/** Reads records straight from the API, to compare with what the screen shows. */
export async function read<T = unknown>(app: App, path: string): Promise<T> {
  return (await call(app, "GET", path)).json() as Promise<T>;
}

export async function send<T = unknown>(
  app: App,
  method: string,
  path: string,
  body: object,
  email?: string,
): Promise<T> {
  return (await call(app, method, path, body, email)).json() as Promise<T>;
}

export const remove = (app: App, path: string) => call(app, "DELETE", path);

export async function dealNamed(app: App, name: string): Promise<Deal> {
  const deal = (await read<Deal[]>(app, "deals")).find((each) => each.name === name);
  if (!deal) throw new Error(`No deal is named ${name}`);
  return deal;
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
