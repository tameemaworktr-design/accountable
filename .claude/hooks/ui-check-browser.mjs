// Keeps the ui-check subagent on the local app, its files in .playwright-mcp/ and its scripts to reading.
import { isAbsolute, relative, resolve, sep } from "node:path";
import { text } from "node:stream/consumers";

const BLOCK = 2;

const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];
const OUTPUT_FOLDER = ".playwright-mcp";

// A script can change a page in endless ways, so this catches the usual ones and not every one
const CHANGES = [
  /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|eval|Function)\b/,
  /\bimport\s*\(/,
  /\.(click|submit|requestSubmit|dispatchEvent|setItem|removeItem|clear|pushState|replaceState)\b/,
  /\blocation(\.\w+)?\s*=(?!=)/,
  /\blocation\.(assign|replace|reload)\b/,
  /\bwindow\.open\b/,
];

function isLocal(address) {
  const url = URL.parse(address);
  return url !== null && /^https?:$/.test(url.protocol) && LOCAL_HOSTS.includes(url.hostname);
}

function isInOutputFolder(filename) {
  const project = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const path = relative(resolve(project, OUTPUT_FOLDER), resolve(project, filename));
  return path !== "" && path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

function findProblem({ url, filename, function: script }) {
  if (url && !isLocal(url)) return `${url} isn't the local app. Only open http://127.0.0.1 or http://localhost`;
  if (filename && !isInOutputFolder(filename)) return `start the filename with ${OUTPUT_FOLDER}/`;
  const change = CHANGES.map((pattern) => pattern.exec(script ?? "")).find(Boolean);
  return change ? `the script uses "${change[0]}". Only read from the page, such as with getComputedStyle` : null;
}

// Any other exit code lets the tool run, so an unexpected error has to block too
try {
  const { tool_input: input } = JSON.parse(await text(process.stdin));
  const problem = findProblem(input);
  if (problem) {
    console.error(`Blocked: ${problem}.`);
    process.exitCode = BLOCK;
  }
} catch (error) {
  console.error(`Blocked: the browser action couldn't be checked. ${error}`);
  process.exitCode = BLOCK;
}
