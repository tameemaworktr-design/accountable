import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, signIn, test } from "./fixtures";
import { root, stopTree } from "./servers";

/** Runs the documented command itself, on spare ports and a new database. */
function dev(folder: string) {
  const child: ChildProcess = spawn("npm run dev", {
    shell: true,
    cwd: root,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NO_COLOR: "1",
      FORCE_COLOR: undefined,
      ACCOUNTABLE_DB: join(folder, "dev.db"),
      ACCOUNTABLE_BACKEND_PORT: "8190",
      ACCOUNTABLE_FRONTEND_PORT: "5390",
      ACCOUNTABLE_AUTH_PORT: "8290",
      // Whatever is set on this computer, npm run dev has to leave the real project alone
      DATABASE_URL: "postgresql://nobody@127.0.0.1:9/none",
      SUPABASE_URL: "https://real-project.example.com",
    },
  });
  const run = { child, output: "" };
  for (const stream of [child.stdout!, child.stderr!]) stream.on("data", (text) => (run.output += text));
  return run;
}

test("npm run dev starts everything and prints the address, and a second start names the busy port", async ({
  page,
}) => {
  const folder = mkdtempSync(join(tmpdir(), "accountable-command-"));
  const first = dev(folder);
  try {
    await expect.poll(() => first.output, { timeout: 20_000 }).toContain("http://127.0.0.1:5390");
    expect(first.output).toContain("Sign in as alex@example.com");
    await page.goto("http://127.0.0.1:5390");
    await signIn(page);
    await expect(page.getByText("30 open deals")).toBeVisible();

    const second = dev(folder);
    const code = await new Promise((resolve) => second.child.once("exit", resolve));
    expect(code).not.toBe(0);
    expect(second.output).toContain("Port 8290 is already in use, and Accountable's sign-in needs it");
  } finally {
    await stopTree(first.child);
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});
