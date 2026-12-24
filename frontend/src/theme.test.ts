import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/theme.css", "utf8");

/** The plain colors set in one block of theme.css, by name. */
function colorsIn(blockStart: string): Record<string, string> {
  const block = css.split(blockStart)[1]!.split("}")[0]!;
  return Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex]),
  );
}

const light = colorsIn("@theme {");
const modes = { light, dark: { ...light, ...colorsIn(':root[data-mode="dark"] {') } };

function brightness(hex: string) {
  const [red, green, blue] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string) {
  const [darker, lighter] = [brightness(one), brightness(other)].sort((a, b) => a - b) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

const WHITE = "#ffffff";
const PAIRS: [text: string, ...backgrounds: string[]][] = [
  ["ink", "page", "surface", "raised", "hover", "column", "badge", "lost"],
  ["quiet", "page", "surface", "raised", "hover", "column"],
  ["link", "page", "surface", "hover"],
  ["error", "surface", "hover"],
  ["midnight", "green", "green-hover", "marigold", "coral"],
  ["mist", "midnight"],
  [WHITE, "midnight", "danger", "danger-hover", "negotiation", "ticked"],
  ...["green", "marigold", "coral", "cerulean", "raspberry"].map((name): [string, string] => [
    `${name}-deep`,
    `${name}-tint`,
  ]),
];

test.each(Object.entries(modes))("text is easy to read on every background in %s mode", (_, colors) => {
  const color = (name: string) => (name === WHITE ? WHITE : colors[name]!);
  const tooFaint = PAIRS.flatMap(([text, ...backgrounds]) =>
    backgrounds
      .filter((background) => !(contrast(color(text), color(background)) >= 4.5))
      .map((background) => `${text} on ${background}`),
  );
  expect(tooFaint).toEqual([]);
});
