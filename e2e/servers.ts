import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { localSettings } from "../scripts/local-settings.mjs";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const windows = process.platform === "win32";

export interface Ports {
  backend: number;
  frontend: number;
  signIn: number;
}

export const ALEX = "alex@example.com";
export const SAM = "sam@example.com";
/** The stand-in's made-up people all share it. */
export const PASSWORD = "accountable";

/** One running copy of Accountable, with its own stand-in for sign-in, temporary database and ports. */
export class App {
  url: string;
  readonly api: string;
  private readonly folder = mkdtempSync(join(tmpdir(), "accountable-test-"));
  private readonly env: NodeJS.ProcessEnv;
  private readonly signInUrl: string;
  private readonly tokens = new Map<string, Promise<string>>();
  private standIn?: ChildProcess;
  private backend?: ChildProcess;
  private frontend?: ChildProcess;

  constructor(number: number, firstPorts: Ports) {
    const backendPort = firstPorts.backend + number;
    const frontendPort = firstPorts.frontend + number;
    this.url = `http://127.0.0.1:${frontendPort}`;
    this.api = `http://127.0.0.1:${backendPort}/api`;
    const signInPort = firstPorts.signIn + number;
    this.signInUrl = `http://127.0.0.1:${signInPort}/auth/v1`;
    this.env = {
      ...localSettings(process.env, signInPort),
      ACCOUNTABLE_DB: join(this.folder, "test.db"),
      ACCOUNTABLE_BACKEND_PORT: String(backendPort),
      ACCOUNTABLE_FRONTEND_PORT: String(frontendPort),
    };
  }

  async start() {
    await Promise.all([this.startStandIn(), this.startBackend(), this.startFrontend()]);
  }

  /** The way Render runs it: the backend alone serves the built frontend. */
  async startBuilt() {
    const website = join(this.folder, "website");
    const vite = [VITE, "build", "--outDir", website, "--logLevel", "error"];
    const built = spawnSync(process.execPath, vite, { cwd: join(root, "frontend"), env: this.env, encoding: "utf8" });
    if (built.status !== 0) throw new Error(`The frontend didn't build:\n${built.stderr}`);
    this.env.ACCOUNTABLE_WEBSITE = website;
    this.url = new URL(this.api).origin;
    await Promise.all([this.startStandIn(), this.startBackend("--website")]);
  }

  private async startStandIn() {
    this.standIn = this.launch(process.execPath, [join(root, "scripts", "auth-stand-in.mjs")], root);
    await answering(`${this.signInUrl}/.well-known/jwks.json`, this.standIn);
  }

  /** For calls made straight to the API. */
  token(email = ALEX): Promise<string> {
    if (!this.tokens.has(email)) this.tokens.set(email, this.askForToken(email));
    return this.tokens.get(email)!;
  }

  private async askForToken(email: string): Promise<string> {
    const answer = await fetch(`${this.signInUrl}/token?grant_type=password`, {
      method: "POST",
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    if (!answer.ok) throw new Error(`Signing in as ${email} answered ${answer.status}`);
    return ((await answer.json()) as { access_token: string }).access_token;
  }

  async startBackend(...options: string[]) {
    this.backend = this.launch("uv", [...PYTHON, "-m", "app.main", ...options], root);
    await answering(`${this.api}/health`, this.backend);
  }

  async stopBackend() {
    await stopTree(this.backend);
    this.backend = undefined;
  }

  private async startFrontend() {
    this.frontend = this.launch(process.execPath, [VITE], join(root, "frontend"));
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
    await Promise.all([stopTree(this.standIn), stopTree(this.backend), stopTree(this.frontend)]);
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

const VITE = join(root, "node_modules", "vite", "bin", "vite.js");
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
