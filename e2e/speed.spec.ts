import { expect, test } from "./fixtures";

const SCREENS = [
  ["/", "Expected revenue, US dollars"],
  ["/organizations", "500 organizations"],
  ["/contacts", "500 contacts"],
  ["/deals", "500 deals"],
  ["/pipeline", "Deal 006"],
  ["/organizations/1", "Deal 001"],
  ["/contacts/1", "Activity 001"],
  ["/deals/1", "Activity 001"],
] as const;

test("with 500 of each record, every screen shows its data within about a second", async ({ page, app }) => {
  await app.useBulkData();
  // The first load prepares the libraries, which happens once each time the app starts
  await page.goto("/");
  await expect(page.getByText("Expected revenue, US dollars")).toBeVisible();
  const times: Record<string, number> = {};
  for (const [address, text] of SCREENS) {
    const start = performance.now();
    await page.goto(address);
    await page.getByText(text, { exact: true }).first().waitFor();
    times[address] = Math.round(performance.now() - start);
  }
  console.log("Milliseconds to load with 500 of each record:", times);
  for (const [address, time] of Object.entries(times)) expect.soft(time, address).toBeLessThan(1200);
});
