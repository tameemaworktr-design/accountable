import { expect, SIGNED_OUT, signIn, test } from "./fixtures";
import { App } from "./servers";

test.use({ storageState: SIGNED_OUT });

test("the built app runs as one service, as it does on Render", async ({ page, firstPorts }, info) => {
  test.setTimeout(60_000);
  const { backend, frontend, signIn: signInPort } = firstPorts;
  const spare = 50;
  const built = new App(info.parallelIndex, {
    backend: backend + spare,
    frontend: frontend + spare,
    signIn: signInPort + spare,
  });
  try {
    await built.startBuilt();
    await page.goto(`${built.url}/organizations/1`);
    await signIn(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Trading");
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("Name").fill("Northwind Traders");
    await page.getByRole("button", { name: "Save organization" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Traders");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Traders");

    expect((await fetch(`${built.url}/api/deals`)).status).toBe(401);
    expect((await fetch(`${built.url}/api/nowhere`)).status).toBe(404);
  } finally {
    await built.stop();
  }
});
