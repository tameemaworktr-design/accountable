import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const windows = process.platform === "win32";

export interface Ports {
  backend: number;
  frontend: number;
}

/** One running copy of Accountable, on a temporary database and ports of its own. */
export class App {
  readonly url: string;
  readonly api: string;
  private readonly folder = mkdtempSync(join(tmpdir(), "accountable-test-"));
  private readonly env: NodeJS.ProcessEnv;
  private backend?: ChildProcess;
  private frontend?: ChildProcess;

  constructor(number: number, firstPorts: Ports) {
    const backendPort = firstPorts.backend + number;
    const frontendPort = firstPorts.frontend + number;
    this.url = `http://127.0.0.1:${frontendPort}`;
    this.api = `http://127.0.0.1:${backendPort}/api`;
    this.env = {
      ...process.env,
      ACCOUNTABLE_DB: join(this.folder, "test.db"),
      ACCOUNTABLE_BACKEND_PORT: String(backendPort),
      ACCOUNTABLE_FRONTEND_PORT: String(frontendPort),
    };
  }

  async start() {
    await Promise.all([this.startBackend(), this.startFrontend()]);
  }

  async startBackend() {
    this.backend = this.launch("uv", [...PYTHON, "-m", "app.main"], root);
    await answering(`${this.api}/health`, this.backend);
  }

  async stopBackend() {
    await stopTree(this.backend);
    this.backend = undefined;
  }

  private async startFrontend() {
    const vite = join(root, "node_modules", "vite", "bin", "vite.js");
    this.frontend = this.launch(process.execPath, [vite], join(root, "frontend"));
    await answering(this.url, this.frontend);
  }

  /** The same command as `npm run seed`, on this copy's database. */
  reset() {
    this.python("-m", "app.seed");
  }

  /** 500 of each record in place of the sample data. */
  async useBulkData() {
    await this.stopBackend();
    this.env.ACCOUNTABLE_DB = join(this.folder, "bulk.db");
    this.python("tests/bulk_data.py");
    await this.startBackend();
  }

  async stop() {
    await Promise.all([stopTree(this.backend), stopTree(this.frontend)]);
    rmSync(this.folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }

  private python(...args: string[]) {
    const result = spawnSync("uv", [...PYTHON, ...args], { cwd: root, env: this.env, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`${args.join(" ")} failed:\n${result.stderr}`);
  }

  private launch(command: string, args: string[], cwd: string) {
    // A process group of its own on Mac and Linux, so the whole tree can be stopped together
    return spawn(command, args, { cwd, env: this.env, stdio: ["ignore", "ignore", "inherit"], detached: !windows });
  }
}

const PYTHON = ["run", "--no-sync", "--directory", "backend", "python"];

async function answering(url: string, child: ChildProcess) {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`A server stopped before answering at ${url}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Nothing answered at ${url}`);
}

/** Stopping only the parent would leave its children holding the port and the database file. */
export async function stopTree(child?: ChildProcess) {
  if (!child?.pid || child.exitCode !== null) return;
  const stopped = new Promise((resolve) => child.once("exit", resolve));
  if (windows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
  else process.kill(-child.pid, "SIGKILL");
  await stopped;
}
