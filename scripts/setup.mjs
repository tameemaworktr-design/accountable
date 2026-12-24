// Runs before the other commands. Checks Node.js and uv, installs what's missing or out of date,
// and with --ports checks that nothing else is using the app's ports. npm start needs only --ports=backend.
// Uses only what comes with Node.js, since nothing is installed yet the first time.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "127.0.0.1";
// Given as --ports, or as --ports=backend for only that one
const wanted = process.argv.find((argument) => argument.startsWith("--ports"));
const only = wanted?.split("=")[1];
const PORTS = {
  "sign-in": Number(process.env.ACCOUNTABLE_AUTH_PORT ?? 8001),
  // npm start listens where PORT says, as Render does. npm run dev takes no notice of it
  backend: Number((only && process.env.PORT) || (process.env.ACCOUNTABLE_BACKEND_PORT ?? 8000)),
  frontend: Number(process.env.ACCOUNTABLE_FRONTEND_PORT ?? 5173),
};

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function run(command, args, problem) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit" });
  if (result.status !== 0) stop(problem);
}

/** Installs only when a file that lists the libraries has changed, so later starts work offline. */
function installIfChanged(folder, files, install) {
  const hash = createHash("sha256");
  for (const file of files) hash.update(readFileSync(join(root, file)));
  const current = hash.digest("hex");
  const stamp = join(root, folder, ".accountable-installed");
  if (existsSync(stamp) && readFileSync(stamp, "utf8") === current) return;
  install();
  writeFileSync(stamp, current);
}

function answers(port) {
  return new Promise((resolve) => {
    const socket = connect({ port, host: HOST, timeout: 500 });
    const finish = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.on("connect", () => finish(true));
    socket.on("error", () => finish(false));
    socket.on("timeout", () => finish(false));
  });
}

function canListen(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.on("error", () => resolve(false));
    server.listen({ port, host: HOST, exclusive: true }, () => server.close(() => resolve(true)));
  });
}

if (Number(process.versions.node.split(".")[0]) < 24) {
  stop(`Accountable needs Node.js 24 or later, and this is ${process.version}. Get it from https://nodejs.org`);
}
if (spawnSync("uv", ["--version"]).status !== 0) {
  stop(
    "Accountable needs uv, which wasn't found. Install it from https://docs.astral.sh/uv, then open a new terminal.",
  );
}

const offline = "Check the internet connection, which is needed the first time, then try again.";
installIfChanged("node_modules", ["package.json", "frontend/package.json", "package-lock.json"], () => {
  console.log("Installing the frontend's libraries.");
  const npm = process.env.npm_execpath;
  if (!npm) stop("Start this with npm, such as: npm run dev");
  run(
    process.execPath,
    [npm, "install", "--no-audit", "--no-fund"],
    `The frontend's libraries didn't install. ${offline}`,
  );
  // A copy downloaded without Git has no commits to check
  if (existsSync(join(root, ".git"))) {
    run(process.execPath, ["node_modules/lefthook/bin/index.js", "install"], "The pre-commit hook didn't install.");
  }
});
installIfChanged(".venv", ["pyproject.toml", "uv.lock", ".python-version"], () => {
  console.log("Installing the backend's libraries.");
  run("uv", ["sync", "--locked"], `The backend's libraries didn't install. ${offline}`);
});

if (wanted) {
  for (const [part, port] of Object.entries(PORTS).filter(([part]) => !only || part === only)) {
    if ((await answers(port)) || !(await canListen(port))) {
      stop(
        `Port ${port} is already in use, and Accountable's ${part} needs it. ` +
          "Accountable may already be running in another window. Close whatever is using the port, then try again.",
      );
    }
  }
  console.log("Starting Accountable. The address to open appears below in a moment.");
}
