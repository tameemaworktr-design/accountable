// Runs the stand-in for sign-in, the backend and the frontend together, on local data only.
import concurrently from "concurrently";
import { localSettings } from "./local-settings.mjs";

const env = localSettings(process.env, process.env.ACCOUNTABLE_AUTH_PORT ?? 8001);
// concurrently adds this program's own settings to each command's, so the real ones go from here too
for (const name of Object.keys(process.env)) if (!(name in env)) delete process.env[name];

const { result } = concurrently(
  [
    { name: "sign-in", command: "node scripts/auth-stand-in.mjs", env },
    { name: "backend", command: "npm run start:backend", env },
    { name: "frontend", command: "npm run start:frontend", env },
  ],
  { killOthersOn: ["failure", "success"] },
);
result.catch(() => (process.exitCode = 1));
