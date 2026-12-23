// Holds the frontend back until the backend answers, so the first page never opens on an error
const port = process.env.ACCOUNTABLE_BACKEND_PORT ?? "8000";
const deadline = Date.now() + 60_000;

while (true) {
  const answer = await fetch(`http://127.0.0.1:${port}/api/health`).catch(() => null);
  if (answer?.ok) break;
  if (Date.now() > deadline) {
    console.error("The backend didn't start. Any messages above should say why.");
    process.exit(1);
  }
  await new Promise((resolve) => setTimeout(resolve, 100));
}
