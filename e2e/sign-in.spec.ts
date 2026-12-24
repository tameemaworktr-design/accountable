import { expect, openMenu, SIGNED_OUT, signIn, test } from "./fixtures";

const heading = "heading" as const;

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });

  test("every page shows the sign-in screen and no records", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/")) asked.push(request.url());
    });
    for (const address of ["/", "/organizations", "/contacts/1", "/deals", "/deals/25", "/pipeline", "/nowhere"]) {
      await page.goto(address);
      await expect(page.getByRole(heading, { level: 1 })).toHaveText("Sign in");
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await expect(page).toHaveTitle("Sign in - Accountable");
    }
    expect(asked).toEqual([]);
  });

  test("the API refuses without a token", async ({ app }) => {
    for (const path of ["organizations", "contacts/1", "deals", "activities?deal_id=1", "dashboard"]) {
      expect((await fetch(`${app.api}/${path}`)).status, path).toBe(401);
    }
    expect((await fetch(`${app.api}/deals/1`, { method: "DELETE" })).status).toBe(401);
  });

  test("signing in opens the page that was asked for, and a reload stays signed in", async ({ page }) => {
    await page.goto("/organizations/1");
    await signIn(page);
    await expect(page.getByRole(heading, { level: 1 })).toHaveText("Northwind Trading");
    await page.reload();
    await expect(page.getByRole(heading, { level: 1 })).toHaveText("Northwind Trading");
  });

  test("a wrong password says so, and keeps the email", async ({ page, allowConsole }) => {
    allowConsole(/400/);
    await page.goto("/");
    await signIn(page, "alex@example.com", "not it");
    await expect(page.getByRole("alert")).toHaveText(
      "That email and password don't match. Check them, then try again.",
    );
    await expect(page.getByLabel("Email")).toHaveValue("alex@example.com");
  });
});

test("signing out in one tab signs out the other", async ({ page, context }) => {
  await page.goto("/deals");
  const other = await context.newPage();
  await other.goto("/contacts");
  await expect(other.getByRole(heading, { level: 1 })).toHaveText("Contacts");
  await (await openMenu(page)).getByRole("menuitem", { name: "Sign out" }).click();
  for (const tab of [page, other]) await expect(tab.getByRole(heading, { level: 1 })).toHaveText("Sign in");
  await other.reload();
  await expect(other.getByRole(heading, { level: 1 })).toHaveText("Sign in");
});

test("a token the backend refuses is renewed without anyone noticing", async ({ page, allowConsole }) => {
  allowConsole(/401/);
  let refused = 0;
  await page.route("**/api/deals", async (route) => {
    if (refused++ === 0) await route.fulfill({ status: 401, json: { message: "Sign in to continue." } });
    else await route.continue();
  });
  await page.goto("/deals");
  await expect(page.getByRole("status")).toHaveText("60 deals");
  expect(refused).toBeGreaterThan(1);
});
