import type { CDPSession, Locator, Page } from "@playwright/test";
import { chooseTheme, expect, openMenu, SIGNED_OUT, test } from "./fixtures";

const LIGHT = { page: "rgb(240, 244, 245)", panel: "rgb(255, 255, 255)" };
const DARK = { page: "rgb(4, 35, 46)", panel: "rgb(0, 0, 0)" };
const MIDNIGHT = "rgb(7, 59, 76)";

const SECTIONS = ["/", "/organizations", "/contacts", "/deals", "/pipeline"];
const RECORDS = ["/organizations/1", "/contacts/1", "/deals/25"];

const toHaveBackground = (item: Locator, color: string) => expect(item).toHaveCSS("background-color", color);

async function isLight(page: Page) {
  await toHaveBackground(page.locator("body"), LIGHT.page);
  await toHaveBackground(page.locator(".panel").first(), LIGHT.panel);
}

async function isDark(page: Page) {
  await toHaveBackground(page.locator("body"), DARK.page);
  await toHaveBackground(page.locator(".panel").first(), DARK.panel);
}

test("the app opens in light mode, even when the computer is set to dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await isLight(page);
});

test("switching works, and the choice is remembered after a reload", async ({ page }) => {
  await page.goto("/");
  await isLight(page);
  await chooseTheme(page, "Dark");
  await isDark(page);
  await page.reload();
  await isDark(page);
  await chooseTheme(page, "Light");
  await isLight(page);
  await page.reload();
  await isLight(page);
});

test("the menu is on every page, and dark mode carries across them", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  for (const name of ["Organizations", "Contacts", "Deals", "Pipeline"]) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByRole("button", { name: "AR, your menu" })).toBeVisible();
    await toHaveBackground(page.locator("body"), DARK.page);
  }
  for (const address of ["/deals/25", "/nowhere"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "AR, your menu" })).toBeVisible();
    await toHaveBackground(page.locator("body"), DARK.page);
  }
});

test("a page opens dark before the app's own code arrives", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/src/main.tsx*", async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });
  await toHaveBackground(page.locator("body"), DARK.page);
  await expect(page.locator("#root")).toBeEmpty();
  release();
  await isDark(page);
});

test("switching keeps what was typed", async ({ page }) => {
  await page.goto("/deals");
  const search = page.getByRole("searchbox");
  await search.fill("priya");
  const found = await page.locator("tbody tr").count();
  await chooseTheme(page, "Dark");
  await isDark(page);
  await expect(search).toHaveValue("priya");
  await expect(page.locator("tbody tr")).toHaveCount(found);
});

test("charts, dialogs, form fields and messages follow the mode", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");

  const revenue = page.getByRole("region", { name: "Revenue won" });
  await expect(revenue.locator(".recharts-cartesian-axis-tick-value").first()).toHaveCSS("fill", "rgb(157, 178, 186)");
  await revenue.locator("svg.recharts-surface").hover();
  await toHaveBackground(revenue.locator(".recharts-tooltip-wrapper > div"), MIDNIGHT);

  await page.getByRole("checkbox").first().click();
  await toHaveBackground(page.locator("[data-sonner-toast]"), MIDNIGHT);

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await toHaveBackground(page.getByRole("dialog"), DARK.panel);
  await toHaveBackground(page.getByLabel("Name"), DARK.panel);
  // Makes the browser draw its own parts dark, such as the date picker
  await expect(page.getByLabel("Expected close")).toHaveCSS("color-scheme", "dark");
});

/** Every piece of text on show that is fainter than 4.5:1 against what's behind it. */
const faintText = (page: Page) =>
  page.evaluate(() => {
    type Color = [red: number, green: number, blue: number, alpha: number];
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;

    function read(color: string): Color {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = canvas.getImageData(0, 0, 1, 1).data as unknown as Color;
      return [red, green, blue, alpha / 255];
    }
    const over = (top: Color, under: Color) =>
      [0, 1, 2].map((i) => top[i]! * top[3] + under[i]! * (1 - top[3])).concat(1) as Color;
    const behind = (element: Element | null): Color =>
      element
        ? over(read(getComputedStyle(element).backgroundColor), behind(element.parentElement))
        : [255, 255, 255, 1];
    function brightness(color: Color) {
      const [red, green, blue] = color
        .slice(0, 3)
        .map((part) => part / 255)
        .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4)) as [number, number, number];
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    }
    function contrast(color: string, background: Color) {
      const [darker, lighter] = [brightness(over(read(color), background)), brightness(background)].sort(
        (a, b) => a - b,
      ) as [number, number];
      return (lighter + 0.05) / (darker + 0.05);
    }

    const hasOwnText = (element: Element) =>
      element.matches("input:not([type=checkbox]), select, textarea") ||
      [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
    const shown = [...document.querySelectorAll("body *")].filter(
      (element) =>
        hasOwnText(element) &&
        element.checkVisibility() &&
        !element.matches("script, style, option, :disabled *, :disabled"),
    );
    const faint = shown.flatMap((element) => {
      const style = getComputedStyle(element);
      const background = behind(element);
      const colors = [element instanceof SVGElement ? style.fill : style.color];
      if (element.matches(":placeholder-shown")) colors.push(getComputedStyle(element, "::placeholder").color);
      return colors
        .map((color) => contrast(color, background))
        .filter((ratio) => ratio < 4.5)
        .map((ratio) => `${element.textContent || element.getAttribute("name")}: ${ratio.toFixed(2)}`);
    });
    return { checked: shown.length, faint };
  });

test("all text is easy to read in dark mode", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");

  async function check(what: string) {
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    const { checked, faint } = await faintText(page);
    expect(checked, what).toBeGreaterThan(8);
    expect.soft(faint, what).toEqual([]);
  }

  for (const address of [...SECTIONS, ...RECORDS, "/nowhere"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(address);
  }
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
  await check("the deal form with an error");
  await page.goto("/");
  await openMenu(page);
  await check("the user menu");
  await page.keyboard.press("Escape");
  await page.getByRole("combobox").fill("a");
  await expect(page.getByRole("listbox")).toBeVisible();
  await check("the search results");
});

/** Chrome won't use a saved password in a test, so this puts the email field in the same state. */
async function fillInAsTheBrowser(devtools: CDPSession) {
  await devtools.send("DOM.enable");
  await devtools.send("CSS.enable");
  const { root } = await devtools.send("DOM.getDocument");
  const { nodeId } = await devtools.send("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=email]" });
  await devtools.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["autofill"] });
}

/** The color really on show near the field's right-hand end, as Chrome's own style can't be read from the page. */
async function colorInside(page: Page, field: Locator): Promise<string> {
  const picture = (await field.screenshot({ animations: "disabled" })).toString("base64");
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas").getContext("2d")!;
    canvas.drawImage(image, 30 - image.width, -image.height / 2);
    return `rgb(${[...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(", ")})`;
  }, picture);
}

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });

  test("the sign-in screen opens in the remembered mode, and its text is easy to read", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByLabel("Email")).toBeVisible();
    for (const mode of ["light", "dark"]) {
      await page.evaluate((chosen) => localStorage.setItem("accountable-mode", chosen), mode);
      await page.reload();
      await expect(page.getByLabel("Email")).toBeVisible();
      await toHaveBackground(page.locator("body"), mode === "dark" ? DARK.page : LIGHT.page);
      const { checked, faint } = await faintText(page);
      expect(checked, mode).toBeGreaterThan(5);
      expect(faint, mode).toEqual([]);
    }
  });

  test("fields the browser fills in keep the app's colors", async ({ page, context }) => {
    await page.goto("/");
    const email = page.getByLabel("Email");
    const devtools = await context.newCDPSession(page);
    for (const [mode, panel, ink] of [
      ["light", LIGHT.panel, MIDNIGHT],
      ["dark", DARK.panel, "rgb(205, 216, 219)"],
    ] as const) {
      await page.evaluate((chosen) => localStorage.setItem("accountable-mode", chosen), mode);
      await page.reload();
      await email.fill("alex@example.com");
      await page.getByLabel("Password").focus();
      await fillInAsTheBrowser(devtools);
      expect(await email.evaluate((field) => field.matches(":autofill")), mode).toBe(true);
      expect(await colorInside(page, email), mode).toBe(panel);
      await expect(email, mode).toHaveCSS("-webkit-text-fill-color", ink);
    }
  });
});
