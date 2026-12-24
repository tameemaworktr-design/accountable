// Stops Claude from changing .env, which holds secrets.
import { text } from "node:stream/consumers";

const BLOCK = 2;

const isEnvFile = (path) => /(^|[\\/])\.env$/i.test(path);

// A shell can write a file in endless ways, so this catches the usual ones and not every one
const ENV_FILE = String.raw`["']?(?:[^\s"';|&<>]*[\\/])?\.env(?![\w.-])`;
const WRITERS =
  "tee|cp|mv|rm|touch|truncate|ln|dd|install|sed|perl|del|erase|copy|move|ren|" +
  "(?:set|add|clear)-content|out-file|(?:new|remove|copy|move|rename)-item";
const REDIRECTS_TO_ENV = new RegExp(String.raw`>\|?\s*${ENV_FILE}`, "i");
const WRITES_TO_ENV = new RegExp(String.raw`(?:^|[\s;|&(])(?:${WRITERS})\s[^;|&\n]*?${ENV_FILE}`, "i");
const commandWritesEnv = (command) => REDIRECTS_TO_ENV.test(command) || WRITES_TO_ENV.test(command);

const { tool_input: input } = JSON.parse(await text(process.stdin));
const path = input.file_path ?? input.notebook_path;

if (path ? isEnvFile(path) : commandWritesEnv(input.command ?? "")) {
  console.error("Claude can't change .env, as it holds secrets. Ask the user to make this change themselves.");
  process.exitCode = BLOCK;
}
