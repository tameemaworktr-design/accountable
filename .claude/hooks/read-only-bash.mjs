// Lets the reviewer subagent run only commands that read, and never .env. Anything not listed here is blocked.
import { text } from "node:stream/consumers";

const BLOCK = 2;

const anyArguments = () => true;
const noneMatch = (pattern) => (args) => !args.some((arg) => pattern.test(arg));
const allMatch = (pattern) => (args) => args.every((arg) => pattern.test(arg));

const namesEnvFile = (word) => /(^|\W|^-\w+)\.env$/i.test(word) && word !== "--exclude=.env";

// A recursive search reads .env without naming it
const RECURSIVE = /^(-[A-Za-z]*[rR]|--(dereference-)?r|--directories|-d)/;
const grepSkipsEnv = (args) => !args.some((arg) => RECURSIVE.test(arg)) || args.includes("--exclude=.env");

const BRANCH_FLAGS = /^(-a|-r|-l|-vv?|--all|--remotes|--list|--show-current|--merged|--no-merged|--contains)$/;
const BRANCH_FILTERS = /^(-l|--list|--merged|--no-merged|--contains)$/;
// Without one of the filters, a name given to git branch creates that branch
const branchOnlyLists = (args) =>
  args.some((arg) => BRANCH_FILTERS.test(arg))
    ? args.every((arg) => !arg.startsWith("-") || BRANCH_FLAGS.test(arg))
    : args.every((arg) => BRANCH_FLAGS.test(arg));

// Git accepts shortened options, so this refuses every --o... except the harmless ones.
// It keeps out --output, which writes a file, and --open-files-in-pager, which runs a program.
const noOutputOption = noneMatch(/^--o(?!neline$|nly-matching$|r$)/);
const noPagerOption = noneMatch(/^-[A-Za-z]*O/);
// These make git grep search ignored files, such as .env
const noIgnoredFiles = noneMatch(/^--no-[ie]/);

const GIT_COMMANDS = {
  blame: noOutputOption,
  branch: branchOnlyLists,
  "cat-file": noOutputOption,
  describe: noOutputOption,
  diff: noOutputOption,
  grep: (args) => noOutputOption(args) && noPagerOption(args) && noIgnoredFiles(args),
  log: noOutputOption,
  "ls-files": noOutputOption,
  "ls-tree": noOutputOption,
  "merge-base": noOutputOption,
  "rev-list": noOutputOption,
  "rev-parse": noOutputOption,
  shortlog: noOutputOption,
  show: noOutputOption,
  status: noOutputOption,
};

function gitOnlyReads(args) {
  const [command, ...rest] = args[0] === "--no-pager" ? args.slice(1) : args;
  return Object.hasOwn(GIT_COMMANDS, command) && GIT_COMMANDS[command](rest);
}

// sed can write files and run commands from its script, so only printing lines is allowed
const sedOnlyPrints = ([flag, script, ...files]) =>
  flag === "-n" && /^[\d,$;p ]+$/.test(script ?? "") && files.every((file) => !file.startsWith("-"));

const COMMANDS = {
  basename: anyArguments,
  cat: anyArguments,
  cd: anyArguments,
  cut: anyArguments,
  diff: noneMatch(/^(-[A-Za-z]*r|--rec)/),
  dirname: anyArguments,
  echo: anyArguments,
  find: noneMatch(/^-(exec|ok|delete|fprint|fls)/),
  git: gitOnlyReads,
  grep: grepSkipsEnv,
  head: anyArguments,
  ls: anyArguments,
  nl: anyArguments,
  pwd: anyArguments,
  // Hidden files are left out because .env is one
  rg: noneMatch(/^(--(pre|hostname-bin|hidden|unrestricted)|-[A-Za-z]*[u.])/),
  sed: sedOnlyPrints,
  sort: allMatch(/^([^-].*|-[bdfghnrsuV]+|-[bdfghnrsuV]*k[\d.,bdfgnr]*|-t.?)$/),
  tail: anyArguments,
  tr: anyArguments,
  true: anyArguments,
  // A second file name given to uniq is written to
  uniq: allMatch(/^-/),
  wc: anyArguments,
};

// One rule for each kind of shell text, tried in order. A rule adds to the current word, ends it, ends the
// command or skips. Text that matches no rule, such as $(...), a redirect to a file or &, is refused.
const RULES = [
  // A wildcard after a leading dot, such as .e*, could stand for .env
  { pattern: /(?<![^\s/'"])\.(?=[^\s;|&/]*[*?[])/y, action: "refuse" },
  { pattern: /\\\n/y, action: "skip" },
  { pattern: /\\([^\n])/y, action: "add" },
  { pattern: /'([^']*)'/y, action: "add" },
  { pattern: /"((?:[^"\\$`]|\\[^]|\$(?![\w{([!#$*?@-]))*)"/y, action: "addEscaped" },
  { pattern: /#[^\n]*/y, action: "skip", onlyBetweenWords: true },
  { pattern: /[12]?>[ \t]*\/dev\/null(?=[\s;|&]|$)|2>&1(?=[\s;|&]|$)/y, action: "endWord", onlyBetweenWords: true },
  { pattern: /[ \t]+/y, action: "endWord" },
  { pattern: /&&|\|\||[;|\n]/y, action: "endCommand" },
  // Braces are only literal when they hold no list, as in HEAD@{1}
  { pattern: /(\{\w*\})/y, action: "add" },
  { pattern: /(\$)(?=[\s;|&]|$)/y, action: "add" },
  { pattern: /([^\s\\'"`$#&;|<>(){}])/y, action: "add" },
  { pattern: /(#)/y, action: "add" },
];

function matchRule(command, position, betweenWords) {
  for (const { pattern, action, onlyBetweenWords } of RULES) {
    if (onlyBetweenWords && !betweenWords) continue;
    pattern.lastIndex = position;
    const match = pattern.exec(command);
    if (match) return { action, length: match[0].length, value: match[1] };
  }
  return null;
}

// Splits a command line into its commands, each a list of words. Returns null for syntax it doesn't allow.
function parse(command) {
  const commands = [[]];
  let word = null;
  let position = 0;
  while (position < command.length) {
    const match = matchRule(command, position, word === null);
    if (!match || match.action === "refuse") return null;
    position += match.length;
    if (match.action === "add") word = (word ?? "") + match.value;
    if (match.action === "addEscaped") {
      word = (word ?? "") + match.value.replace(/\\\n/g, "").replace(/\\([$`"\\])/g, "$1");
    }
    if (match.action.startsWith("end") && word !== null) {
      commands.at(-1).push(word);
      word = null;
    }
    if (match.action === "endCommand") commands.push([]);
  }
  if (word !== null) commands.at(-1).push(word);
  return commands.filter((words) => words.length > 0);
}

const onlyReads = ([name, ...args]) => Object.hasOwn(COMMANDS, name) && COMMANDS[name](args);

function findProblem(command) {
  const commands = parse(command);
  if (!commands) {
    return "it uses shell syntax that isn't allowed. Leave out $, backticks, brackets, brace lists, &, names like .e* and redirects to files, or put them in single quotes if they are part of a search";
  }
  if (commands.flat().some(namesEnvFile)) return "it names .env, which holds secrets";
  const refused = commands.find((words) => !onlyReads(words));
  if (refused?.[0] === "grep") return "a recursive grep needs --exclude=.env. git grep works without it";
  return refused ? `"${refused.join(" ")}" isn't on the list of commands and options that only read` : null;
}

// Any other exit code lets the command run, so an unexpected error has to block too
try {
  const { tool_input: input } = JSON.parse(await text(process.stdin));
  const problem = findProblem(input.command);
  if (problem) {
    console.error(`Blocked: ${problem}. Allowed: ${Object.keys(COMMANDS).join(", ")}.`);
    console.error(
      `Allowed after git: ${Object.keys(GIT_COMMANDS).join(", ")}. The Read, Grep and Glob tools work too.`,
    );
    process.exitCode = BLOCK;
  }
} catch (error) {
  console.error(`Blocked: the command couldn't be checked. ${error}`);
  process.exitCode = BLOCK;
}
