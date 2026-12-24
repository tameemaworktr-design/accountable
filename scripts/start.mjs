// Builds the app and runs it the way Render does, on the team's Supabase project named in .env.
import { spawn, spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const NEEDED = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

try {
  process.loadEnvFile(join(root, ".env"));
} catch {
  // The settings may already be set some other way, and the next check says if they aren't
}
const missing = NEEDED.filter((name) => !process.env[name]?.trim());
if (missing.length > 0) {
  stop(`npm start needs ${missing.join(", ")} in .env. See .env.example. For local work, use npm run dev.`);
}

// The build has no use for the database, so it isn't told about it
const forBuild = { ...process.env };
delete forBuild.DATABASE_URL;
const build = spawnSync("npm run build", { cwd: root, stdio: "inherit", shell: true, env: forBuild });
if (build.status !== 0) stop("The frontend didn't build. The messages above say why.");

const port = process.env.PORT ?? process.env.ACCOUNTABLE_BACKEND_PORT ?? "8000";
console.log(`\nStarting Accountable on your Supabase project. Open http://127.0.0.1:${port}\n`);
const backend = ["run", "--no-sync", "--directory", "backend", "python", "-m", "app.main", "--website"];
spawn("uv", backend, { cwd: root, stdio: "inherit" }).on("exit", (code) => (process.exitCode = code ?? 1));
