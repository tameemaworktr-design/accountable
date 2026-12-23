import { expect, test } from "./fixtures";

test("a dialog starts on its first field, and gives focus back when it closes", async ({ page }) => {
  await page.goto("/organizations");
  const add = page.getByRole("button", { name: "Add organization" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Name")).toBeFocused();
  await page.keyboard.type("Keyboard Co");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("26 organizations");
  await expect(add).toBeFocused();

  const remove = page.getByRole("button", { name: "Delete Northwind Trading" });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(remove).toBeFocused();
});

test("every stop on the way through a form shows a focus ring", async ({ page }) => {
  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByLabel("Type")).toBeFocused();
  for (let i = 0; i < 16; i++) {
    const ring = await page.evaluate(() => {
      const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement!);
      return `${document.activeElement!.getAttribute("name")}: ${outlineStyle} ${outlineWidth}`;
    });
    expect(ring).toContain("solid 2px");
    await page.keyboard.press("Tab");
  }
});
