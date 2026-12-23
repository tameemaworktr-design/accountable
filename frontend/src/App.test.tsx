import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { contact, deal, organization } from "./test/render";

const nothing = { count: 0, value: 0, expected_revenue: 0 };
const ANSWERS: Record<string, unknown> = {
  "/api/dashboard": {
    today: "2026-12-22",
    open_deals: nothing,
    stages: [],
    months: [
      { month: "2026-11", count: 0, value: 0 },
      { month: "2026-12", count: 0, value: 0 },
    ],
    funnel: [{ stage: "New", value: 0, percent: 0 }],
    follow_ups: [],
    recent_activity: [],
  },
  "/api/organizations": [organization(3, "Northwind Trading")],
  "/api/organizations/3": organization(3, "Northwind Trading"),
  "/api/contacts": [contact(5, "Priya Raman")],
  "/api/contacts/5": contact(5, "Priya Raman"),
  "/api/deals": [deal()],
  "/api/deals/7": deal(),
  "/api/activities?contact_id=5": [],
  "/api/activities?deal_id=7": [],
};

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(async (address: string) =>
      address in ANSWERS
        ? Response.json(ANSWERS[address])
        : Response.json({ message: "This record no longer exists." }, { status: 404 }),
    ),
  );
});

/** Opens the app as if the address had been typed in, which it reads once as it loads. */
async function openAt(address: string) {
  window.history.replaceState(null, "", address);
  vi.resetModules();
  const { App } = await import("./App");
  render(<App />);
  return userEvent.setup();
}

const pageHeading = (name: string) => screen.findByRole("heading", { level: 1, name });
const sidebar = () => within(screen.getByRole("navigation", { name: "Main" }));

test("the sidebar opens each section and marks the current one", async () => {
  const user = await openAt("/");
  await pageHeading("Dashboard");
  for (const [name, path] of [
    ["Organizations", "/organizations"],
    ["Contacts", "/contacts"],
    ["Deals", "/deals"],
    ["Pipeline", "/pipeline"],
    ["Dashboard", "/"],
  ] as const) {
    await user.click(sidebar().getByRole("link", { name }));
    expect(await pageHeading(name)).toBeVisible();
    expect(window.location.pathname).toBe(path);
    expect(sidebar().getByRole("link", { current: "page" })).toHaveAccessibleName(name);
  }
});

test("the name at the top leads back to the dashboard", async () => {
  const user = await openAt("/contacts");
  await pageHeading("Contacts");
  await user.click(screen.getByRole("link", { name: "Accountable" }));
  expect(await pageHeading("Dashboard")).toBeVisible();
});

test.each([
  ["/organizations/3", "Northwind Trading", "Organizations"],
  ["/contacts/5", "Priya Raman", "Contacts"],
  ["/deals/7", "Rollout", "Deals"],
])("%s opens the record, within its section", async (address, name, section) => {
  await openAt(address);
  expect(await pageHeading(name)).toBeVisible();
  expect(sidebar().getByRole("link", { current: "page" })).toHaveAccessibleName(section);
});

test("an unknown address says so, with a way back", async () => {
  const user = await openAt("/invoices");
  expect(await pageHeading("Page not found")).toBeVisible();
  expect(screen.getByText("There's nothing at this address.")).toBeVisible();
  expect(sidebar().queryByRole("link", { current: "page" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Go to the dashboard" }));
  expect(await pageHeading("Dashboard")).toBeVisible();
});

test("a record that no longer exists says so, with a way back to its list", async () => {
  const user = await openAt("/deals/99");
  expect(await pageHeading("Deal not found")).toBeVisible();
  await user.click(within(screen.getByRole("main")).getByRole("link"));
  expect(await pageHeading("Deals")).toBeVisible();
});
