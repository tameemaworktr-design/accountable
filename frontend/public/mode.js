// Runs before the page is drawn, so that dark mode opens dark. src/lib/mode.ts saves the choice.
try {
  const theme = localStorage.getItem("accountable-mode");
  const deviceIsDark = matchMedia("(prefers-color-scheme: dark)").matches;
  if (theme === "dark" || (theme === "system" && deviceIsDark)) document.documentElement.dataset.mode = "dark";
} catch {
  // The browser blocks storage, so the app stays in light mode
}
