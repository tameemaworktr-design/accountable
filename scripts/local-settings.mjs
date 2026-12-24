// The settings for local work: the stand-in for Supabase's sign-in, and the SQLite file.
// Leaves out the real ones, so neither npm run dev nor a test can reach the team's records.
export function localSettings(env, authPort) {
  const settings = {
    ...env,
    ACCOUNTABLE_AUTH_PORT: String(authPort),
    SUPABASE_URL: `http://127.0.0.1:${authPort}`,
    SUPABASE_PUBLISHABLE_KEY: "stand-in",
  };
  for (const name of ["DATABASE_URL", "PORT", "RENDER_EXTERNAL_HOSTNAME"]) delete settings[name];
  return settings;
}
