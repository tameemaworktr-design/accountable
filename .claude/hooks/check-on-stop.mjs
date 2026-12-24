// Runs the quick checks when Claude finishes a turn, and sends any failure back to be fixed.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { text } from "node:stream/consumers";
import { stripVTControlCharacters } from "node:util";

const BLOCK = 2;
const LINES_SHOWN = 80;

const { stop_hook_active: alreadyBlocked } = JSON.parse(await text(process.stdin));
// Blocking a second time could go on forever
if (alreadyBlocked) process.exit(0);

const result = spawnSync("npm run check:quick", {
  cwd: join(import.meta.dirname, "../.."),
  shell: true,
  encoding: "utf8",
  maxBuffer: Infinity,
});
if (result.status === 0) process.exit(0);

const output = stripVTControlCharacters(`${result.stdout}${result.stderr}`).trimEnd().split("\n");
const failedSteps = output
  .filter((line) => /exited with code [1-9]/.test(line))
  .map((line) => line.match(/^\[\w+\]/)?.[0]);
const fromFailedSteps = output.filter((line) => failedSteps.some((step) => step && line.startsWith(step)));
const shown = fromFailedSteps.length > 0 ? fromFailedSteps : output;
console.error("npm run check:quick failed. Find the root cause and fix it, without weakening a rule.\n");
console.error(shown.slice(-LINES_SHOWN).join("\n"));
process.exitCode = BLOCK;
